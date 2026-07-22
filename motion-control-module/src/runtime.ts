import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";
import { CameraSession } from "./camera.js";
import { analyzeFace } from "./face-analysis.js";
import { analyzeHand } from "./hand-analysis.js";
import { BooleanStabilizer, updateFaceControl } from "./interaction.js";
import { clamp, ExponentialSmoother } from "./math.js";
import type {
  MotionModeRuntime,
  MotionRuntimeContext,
  MotionRuntimeFactory,
} from "./types.js";

const HAVE_CURRENT_DATA = 2;

function cameraMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Camera permission was denied. Allow access, then try again.";
    }
    if (error.name === "NotFoundError") return "No camera was found.";
    if (error.name === "NotReadableError") {
      return "The camera is already in use by another application.";
    }
    if (error.name === "SecurityError") {
      return "Camera access requires localhost or HTTPS.";
    }
  }
  return "The camera could not start.";
}

async function createHandLandmarker(context: MotionRuntimeContext) {
  const files = await FilesetResolver.forVisionTasks(context.wasmPath);
  const base = {
    runningMode: "VIDEO" as const,
    numHands: 1,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
  };
  try {
    return await HandLandmarker.createFromOptions(files, {
      ...base,
      baseOptions: { modelAssetPath: context.modelPath, delegate: "GPU" },
    });
  } catch {
    return HandLandmarker.createFromOptions(files, {
      ...base,
      baseOptions: { modelAssetPath: context.modelPath, delegate: "CPU" },
    });
  }
}

async function createFaceLandmarker(context: MotionRuntimeContext) {
  const files = await FilesetResolver.forVisionTasks(context.wasmPath);
  const base = {
    runningMode: "VIDEO" as const,
    numFaces: 1,
    minFaceDetectionConfidence: 0.55,
    minFacePresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
  };
  try {
    return await FaceLandmarker.createFromOptions(files, {
      ...base,
      baseOptions: { modelAssetPath: context.modelPath, delegate: "GPU" },
    });
  } catch {
    return FaceLandmarker.createFromOptions(files, {
      ...base,
      baseOptions: { modelAssetPath: context.modelPath, delegate: "CPU" },
    });
  }
}

class HandRuntime implements MotionModeRuntime {
  private readonly abortController = new AbortController();
  private readonly camera: CameraSession;
  private readonly pinchStabilizer: BooleanStabilizer;
  private readonly xSmoother: ExponentialSmoother;
  private readonly ySmoother: ExponentialSmoother;
  private landmarker: HandLandmarker | null = null;
  private animationFrame = 0;
  private lastVideoTime = -1;
  private lastSeen = 0;
  private rawPinching = false;
  private detected = false;
  private destroyed = false;

  constructor(private readonly context: MotionRuntimeContext) {
    this.camera = new CameraSession(
      context.video,
      context.cameraConstraints,
      this.handleCameraEnded,
    );
    this.pinchStabilizer = new BooleanStabilizer(
      context.pinchConfirmationFrames,
    );
    this.xSmoother = new ExponentialSmoother(0.5, context.smoothingSeconds);
    this.ySmoother = new ExponentialSmoother(0.5, context.smoothingSeconds);
  }

  async start() {
    this.context.onStatus({
      state: "requesting",
      message: "Waiting for camera permission…",
    });
    try {
      await this.camera.start(this.abortController.signal);
    } catch (error) {
      this.context.onStatus({ state: "error", message: cameraMessage(error), error });
      this.destroy();
      throw error;
    }
    if (this.destroyed) return;

    this.context.onStatus({ state: "loading", message: "Loading hand tracking…" });
    try {
      this.landmarker = await createHandLandmarker(this.context);
    } catch (error) {
      this.context.onStatus({
        state: "error",
        message: "Hand tracking assets could not load. Check the model and WASM paths.",
        error,
      });
      this.destroy();
      throw error;
    }
    if (this.destroyed) {
      this.landmarker.close();
      this.landmarker = null;
      return;
    }

    this.context.onStatus({ state: "running", message: "Show one hand." });
    this.animationFrame = requestAnimationFrame(this.readFrame);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.abortController.abort();
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.camera.destroy();
    this.landmarker?.close();
    this.landmarker = null;
    if (this.detected) {
      this.context.onHandSample({ detected: false, x: 0.5, y: 0.5, pinch: false });
    }
    this.detected = false;
  }

  private readFrame = (timestamp: number) => {
    if (this.destroyed || !this.landmarker) return;
    try {
      const video = this.context.video;
      if (
        video.readyState >= HAVE_CURRENT_DATA &&
        video.currentTime !== this.lastVideoTime
      ) {
        this.lastVideoTime = video.currentTime;
        const landmarks = this.landmarker.detectForVideo(video, timestamp).landmarks[0];
        const analysis = landmarks
          ? analyzeHand(landmarks, {
              videoWidth: video.videoWidth,
              videoHeight: video.videoHeight,
              wasPinching: this.rawPinching,
              mirrorX: this.context.mirrorX,
              pinchActivationThreshold:
                this.context.pinchActivationThreshold,
              pinchReleaseThreshold: this.context.pinchReleaseThreshold,
            })
          : null;
        if (analysis) {
          if (!this.detected) {
            this.xSmoother.reset(analysis.position.x);
            this.ySmoother.reset(analysis.position.y);
          }
          this.detected = true;
          this.lastSeen = timestamp;
          this.rawPinching = analysis.isPinching;
          this.context.onHandSample({
            detected: true,
            x: this.xSmoother.next(analysis.position.x, timestamp),
            y: this.ySmoother.next(analysis.position.y, timestamp),
            pinch: this.pinchStabilizer.update(analysis.isPinching),
          });
        }
      }
      if (this.detected && timestamp - this.lastSeen > this.context.lossDelayMs) {
        this.markLost();
      }
    } catch (error) {
      this.context.onError(error);
      this.destroy();
      return;
    }
    this.animationFrame = requestAnimationFrame(this.readFrame);
  };

  private markLost() {
    this.detected = false;
    this.lastSeen = 0;
    this.rawPinching = false;
    this.pinchStabilizer.reset();
    this.context.onHandSample({ detected: false, x: 0.5, y: 0.5, pinch: false });
    this.context.onStatus({ state: "running", message: "Hand lost — show one hand." });
  }

  private handleCameraEnded = () => {
    if (this.destroyed) return;
    const error = new Error("Camera stream ended.");
    this.context.onStatus({ state: "error", message: error.message, error });
    this.context.onError(error);
    this.destroy();
  };
}

class FaceRuntime implements MotionModeRuntime {
  private readonly abortController = new AbortController();
  private readonly camera: CameraSession;
  private readonly xSmoother: ExponentialSmoother;
  private readonly ySmoother: ExponentialSmoother;
  private readonly yawSmoother: ExponentialSmoother;
  private landmarker: FaceLandmarker | null = null;
  private animationFrame = 0;
  private lastVideoTime = -1;
  private lastSeen = 0;
  private detected = false;
  private destroyed = false;
  private faceControl = { neutralX: null as number | null };
  private neutralYaw: number | null = null;

  constructor(private readonly context: MotionRuntimeContext) {
    this.camera = new CameraSession(
      context.video,
      context.cameraConstraints,
      this.handleCameraEnded,
    );
    this.xSmoother = new ExponentialSmoother(0.5, context.smoothingSeconds);
    this.ySmoother = new ExponentialSmoother(0.5, context.smoothingSeconds);
    this.yawSmoother = new ExponentialSmoother(0, context.yawSmoothingSeconds);
  }

  async start() {
    this.context.onStatus({
      state: "requesting",
      message: "Waiting for camera permission…",
    });
    try {
      await this.camera.start(this.abortController.signal);
    } catch (error) {
      this.context.onStatus({ state: "error", message: cameraMessage(error), error });
      this.destroy();
      throw error;
    }
    if (this.destroyed) return;

    this.context.onStatus({ state: "loading", message: "Loading face tracking…" });
    try {
      this.landmarker = await createFaceLandmarker(this.context);
    } catch (error) {
      this.context.onStatus({
        state: "error",
        message: "Face tracking assets could not load. Check the model and WASM paths.",
        error,
      });
      this.destroy();
      throw error;
    }
    if (this.destroyed) {
      this.landmarker.close();
      this.landmarker = null;
      return;
    }

    this.context.onStatus({
      state: "running",
      message: "Move or turn your head left and right.",
    });
    this.animationFrame = requestAnimationFrame(this.readFrame);
  }

  calibrateNeutral() {
    if (this.destroyed) return;
    this.faceControl = { neutralX: null };
    this.neutralYaw = null;
    this.context.onStatus({
      state: "running",
      message: "Face neutral will calibrate on the next detected frame.",
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.abortController.abort();
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.camera.destroy();
    this.landmarker?.close();
    this.landmarker = null;
    if (this.detected) {
      this.context.onFaceSample({
        detected: false,
        x: 0.5,
        y: 0.5,
        headYaw: null,
      });
    }
    this.detected = false;
  }

  private readFrame = (timestamp: number) => {
    if (this.destroyed || !this.landmarker) return;
    try {
      const video = this.context.video;
      if (
        video.readyState >= HAVE_CURRENT_DATA &&
        video.currentTime !== this.lastVideoTime
      ) {
        this.lastVideoTime = video.currentTime;
        const landmarks = this.landmarker.detectForVideo(video, timestamp)
          .faceLandmarks[0];
        const analysis = landmarks
          ? analyzeFace(landmarks, this.context.mirrorX)
          : null;
        if (analysis) {
          if (this.faceControl.neutralX === null) {
            this.xSmoother.reset(analysis.position.x);
            this.ySmoother.reset(analysis.position.y);
            this.yawSmoother.reset(analysis.headYaw);
            this.neutralYaw = analysis.headYaw;
          }
          this.detected = true;
          this.lastSeen = timestamp;
          const smoothedX = this.xSmoother.next(analysis.position.x, timestamp);
          const control = updateFaceControl(
            this.faceControl,
            true,
            smoothedX,
            this.context.faceDeadZone,
          );
          this.faceControl = control.state;
          this.context.onFaceSample({
            detected: true,
            x: control.x,
            y: this.ySmoother.next(analysis.position.y, timestamp),
            headYaw: clamp(
              this.yawSmoother.next(analysis.headYaw, timestamp) -
                (this.neutralYaw ?? analysis.headYaw),
              -1,
              1,
            ),
          });
        }
      }
      if (this.detected && timestamp - this.lastSeen > this.context.lossDelayMs) {
        this.markLost();
      }
    } catch (error) {
      this.context.onError(error);
      this.destroy();
      return;
    }
    this.animationFrame = requestAnimationFrame(this.readFrame);
  };

  private markLost() {
    this.detected = false;
    this.lastSeen = 0;
    this.faceControl = { neutralX: null };
    this.neutralYaw = null;
    this.xSmoother.reset(0.5);
    this.ySmoother.reset(0.5);
    this.yawSmoother.reset(0);
    this.context.onFaceSample({ detected: false, x: 0.5, y: 0.5, headYaw: null });
    this.context.onStatus({ state: "running", message: "Face lost — return to view." });
  }

  private handleCameraEnded = () => {
    if (this.destroyed) return;
    const error = new Error("Camera stream ended.");
    this.context.onStatus({ state: "error", message: error.message, error });
    this.context.onError(error);
    this.destroy();
  };
}

export const defaultRuntimeFactory: MotionRuntimeFactory = {
  create(context) {
    return context.mode === "hand"
      ? new HandRuntime(context)
      : new FaceRuntime(context);
  },
};
