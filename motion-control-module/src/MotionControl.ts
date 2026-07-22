import { idleHandDrag, updateHandInteraction } from "./interaction.js";
import {
  DEFAULT_PINCH_ACTIVATION_THRESHOLD,
  DEFAULT_PINCH_RELEASE_THRESHOLD,
} from "./hand-analysis.js";
import { clamp } from "./math.js";
import { defaultRuntimeFactory } from "./runtime.js";
import {
  INITIAL_MOTION_CONTROL_UPDATE,
  type FaceRuntimeSample,
  type HandRuntimeSample,
  type MotionControlMode,
  type MotionControlOptions,
  type MotionControlStatus,
  type MotionControlUpdate,
  type MotionModeRuntime,
  type MotionRuntimeFactory,
  type RuntimeStatus,
} from "./types.js";

type ResolvedOptions = {
  video: HTMLVideoElement;
  ownsVideo: boolean;
  wasmPath: string;
  handModelPath: string;
  faceModelPath: string;
  mirrorX: boolean;
  cameraConstraints: MediaTrackConstraints;
  handSmoothingSeconds: number;
  faceSmoothingSeconds: number;
  yawSmoothingSeconds: number;
  handDeadZone: number;
  faceDeadZone: number;
  handSensitivity: number;
  faceSensitivity: number;
  invertHandX: boolean;
  invertFaceX: boolean;
  handLossDelayMs: number;
  faceLossDelayMs: number;
  pinchActivationThreshold: number;
  pinchReleaseThreshold: number;
  pinchConfirmationFrames: number;
  maxHorizontalDragDelta: number;
  runtimeFactory: MotionRuntimeFactory;
};

function assetPath(base: string, path: string) {
  return `${base.replace(/\/$/, "")}/${path}`;
}

function positive(value: number) {
  return Math.max(0, value);
}

function horizontalControl(value: number, sensitivity: number, inverted: boolean) {
  const direction = inverted ? -1 : 1;
  return clamp(0.5 + (value - 0.5) * sensitivity * direction);
}

function createInternalVideo() {
  if (typeof document === "undefined") {
    throw new Error("Create MotionControl in a browser, or supply a video element.");
  }
  const video = document.createElement("video");
  video.className = "motion-control-video motion-control-video--internal";
  video.hidden = true;
  video.setAttribute("aria-hidden", "true");
  document.body.append(video);
  return video;
}

function resolveOptions(options: MotionControlOptions): ResolvedOptions {
  const base = options.assetBaseUrl ?? "/motion-control";
  const video = options.video ?? createInternalVideo();
  const mirrorX = options.mirrorX ?? true;
  const smoothingSeconds = positive(options.smoothingSeconds ?? 0.1);
  const pinchActivationThreshold = positive(
    options.pinchActivationThreshold ?? DEFAULT_PINCH_ACTIVATION_THRESHOLD,
  );
  const pinchReleaseThreshold = Math.max(
    pinchActivationThreshold,
    options.pinchReleaseThreshold ?? DEFAULT_PINCH_RELEASE_THRESHOLD,
  );
  video.muted = true;
  video.autoplay = true;
  video.playsInline = true;
  video.dataset.motionControlMirror = String(mirrorX);

  return {
    video,
    ownsVideo: !options.video,
    wasmPath: options.wasmPath ?? assetPath(base, "wasm"),
    handModelPath:
      options.handModelPath ?? assetPath(base, "models/hand_landmarker.task"),
    faceModelPath:
      options.faceModelPath ?? assetPath(base, "models/face_landmarker.task"),
    mirrorX,
    cameraConstraints: options.cameraConstraints ?? {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    handSmoothingSeconds: positive(
      options.handSmoothingSeconds ?? smoothingSeconds,
    ),
    faceSmoothingSeconds: positive(
      options.faceSmoothingSeconds ?? smoothingSeconds,
    ),
    yawSmoothingSeconds: positive(options.yawSmoothingSeconds ?? 0.14),
    handDeadZone: positive(options.handDeadZone ?? 0.012),
    faceDeadZone: positive(options.faceDeadZone ?? 0.026),
    handSensitivity: positive(options.handSensitivity ?? 1),
    faceSensitivity: positive(options.faceSensitivity ?? 1),
    invertHandX: options.invertHandX ?? false,
    invertFaceX: options.invertFaceX ?? false,
    handLossDelayMs: positive(options.handLossDelayMs ?? 220),
    faceLossDelayMs: positive(options.faceLossDelayMs ?? 220),
    pinchActivationThreshold,
    pinchReleaseThreshold,
    pinchConfirmationFrames: Math.max(
      1,
      Math.round(options.pinchConfirmationFrames ?? 3),
    ),
    maxHorizontalDragDelta: positive(
      options.maxHorizontalDragDelta ?? 0.2,
    ),
    runtimeFactory: options.runtimeFactory ?? defaultRuntimeFactory,
  };
}

export class MotionControl {
  private readonly options: ResolvedOptions;
  private readonly updateListeners = new Set<(update: MotionControlUpdate) => void>();
  private readonly statusListeners = new Set<(status: MotionControlStatus) => void>();
  private output: MotionControlUpdate = { ...INITIAL_MOTION_CONTROL_UPDATE };
  private status: MotionControlStatus = {
    mode: "off",
    state: "idle",
    message: "Camera control is off.",
  };
  private activeRuntime: MotionModeRuntime | null = null;
  private handDrag = idleHandDrag();
  private transition = 0;
  private destroyed = false;

  constructor(options: MotionControlOptions = {}) {
    this.options = resolveOptions(options);
    if (options.onUpdate) this.updateListeners.add(options.onUpdate);
    if (options.onStatus) this.statusListeners.add(options.onStatus);
  }

  startHandMode() {
    return this.startMode("hand");
  }

  startFaceMode() {
    return this.startMode("face");
  }

  stop() {
    if (this.destroyed) return;
    this.transition += 1;
    const released = this.handDrag.grabbed;
    this.disposeRuntime();
    this.handDrag = idleHandDrag();
    this.output = {
      ...INITIAL_MOTION_CONTROL_UPDATE,
      mode: "off",
      grabReleased: released,
    };
    this.emitUpdate();
    this.emitStatus({ state: "idle", message: "Camera control is off." });
  }

  destroy() {
    if (this.destroyed) return;
    this.stop();
    this.destroyed = true;
    if (this.options.ownsVideo) this.options.video.remove();
    this.emitStatus({ state: "destroyed", message: "Motion control was destroyed." });
    this.updateListeners.clear();
    this.statusListeners.clear();
  }

  onUpdate(callback: (update: MotionControlUpdate) => void) {
    this.updateListeners.add(callback);
    try {
      callback(this.getSnapshot());
    } catch (error) {
      console.error("MotionControl onUpdate callback failed.", error);
    }
    return () => this.updateListeners.delete(callback);
  }

  onStatus(callback: (status: MotionControlStatus) => void) {
    this.statusListeners.add(callback);
    try {
      callback(this.getStatus());
    } catch (error) {
      console.error("MotionControl onStatus callback failed.", error);
    }
    return () => this.statusListeners.delete(callback);
  }

  getSnapshot() {
    return { ...this.output };
  }

  getStatus() {
    return { ...this.status };
  }

  /** Re-center Face mode on the next detected frame. */
  calibrateFaceNeutral() {
    if (this.destroyed) return false;
    if (this.output.mode !== "face" || !this.activeRuntime?.calibrateNeutral) {
      return false;
    }
    this.activeRuntime.calibrateNeutral();
    return true;
  }

  private async startMode(mode: Exclude<MotionControlMode, "off">) {
    if (this.destroyed) throw new Error("MotionControl has been destroyed.");
    if (this.output.mode === mode && this.activeRuntime) return;

    const transition = ++this.transition;
    const released = this.handDrag.grabbed;
    this.disposeRuntime();
    this.handDrag = idleHandDrag();
    this.output = {
      ...INITIAL_MOTION_CONTROL_UPDATE,
      mode,
      grabReleased: released,
    };
    this.emitUpdate();

    const runtime = this.options.runtimeFactory.create({
      mode,
      video: this.options.video,
      wasmPath: this.options.wasmPath,
      modelPath:
        mode === "hand" ? this.options.handModelPath : this.options.faceModelPath,
      mirrorX: this.options.mirrorX,
      cameraConstraints: this.options.cameraConstraints,
      smoothingSeconds:
        mode === "hand"
          ? this.options.handSmoothingSeconds
          : this.options.faceSmoothingSeconds,
      yawSmoothingSeconds: this.options.yawSmoothingSeconds,
      faceDeadZone: this.options.faceDeadZone,
      lossDelayMs:
        mode === "hand" ? this.options.handLossDelayMs : this.options.faceLossDelayMs,
      pinchActivationThreshold: this.options.pinchActivationThreshold,
      pinchReleaseThreshold: this.options.pinchReleaseThreshold,
      pinchConfirmationFrames: this.options.pinchConfirmationFrames,
      onHandSample: this.handleHandSample,
      onFaceSample: this.handleFaceSample,
      onStatus: (status) => this.handleRuntimeStatus(mode, runtime, status),
      onError: (error) => this.handleRuntimeError(mode, runtime, error),
    });
    this.activeRuntime = runtime;

    try {
      await runtime.start();
    } catch (error) {
      if (transition === this.transition && this.activeRuntime === runtime) {
        const runtimeStatus = this.status;
        this.activeRuntime = null;
        runtime.destroy();
        this.output = { ...INITIAL_MOTION_CONTROL_UPDATE, mode: "off" };
        this.emitUpdate();
        this.emitStatus({
          state: "error",
          message:
            runtimeStatus.state === "error"
              ? runtimeStatus.message
              : "Motion control could not start.",
          error: runtimeStatus.state === "error" ? runtimeStatus.error : error,
        });
      } else {
        runtime.destroy();
      }
      return;
    }

    if (transition !== this.transition || this.activeRuntime !== runtime) {
      runtime.destroy();
    }
  }

  private handleHandSample = (sample: HandRuntimeSample) => {
    if (this.output.mode !== "hand" || !this.activeRuntime) return;
    const x = sample.detected
      ? horizontalControl(
          sample.x,
          this.options.handSensitivity,
          this.options.invertHandX,
        )
      : 0.5;
    const interaction = updateHandInteraction(
      this.handDrag,
      { ...sample, x },
      this.options.handDeadZone,
      this.options.maxHorizontalDragDelta,
    );
    this.handDrag = interaction.state;
    this.output = {
      mode: "hand",
      handDetected: sample.detected,
      faceDetected: false,
      x,
      y: sample.detected ? sample.y : 0.5,
      headYaw: null,
      pinch: sample.detected && sample.pinch,
      grabStarted: interaction.grabStarted,
      dragging: interaction.dragging,
      horizontalDragDelta: interaction.horizontalDragDelta,
      grabReleased: interaction.grabReleased,
    };
    this.emitUpdate();
  };

  private handleFaceSample = (sample: FaceRuntimeSample) => {
    if (this.output.mode !== "face" || !this.activeRuntime) return;
    const x = sample.detected
      ? horizontalControl(
          sample.x,
          this.options.faceSensitivity,
          this.options.invertFaceX,
        )
      : 0.5;
    const headYaw =
      sample.detected && sample.headYaw !== null
        ? clamp(
            sample.headYaw * (this.options.invertFaceX ? -1 : 1),
            -1,
            1,
          )
        : null;
    this.output = {
      mode: "face",
      handDetected: false,
      faceDetected: sample.detected,
      x,
      y: sample.detected ? sample.y : 0.5,
      headYaw,
      pinch: false,
      grabStarted: false,
      dragging: false,
      horizontalDragDelta: 0,
      grabReleased: false,
    };
    this.emitUpdate();
  };

  private handleRuntimeStatus(
    mode: Exclude<MotionControlMode, "off">,
    runtime: MotionModeRuntime,
    status: RuntimeStatus,
  ) {
    if (this.activeRuntime !== runtime || this.output.mode !== mode) return;
    this.emitStatus(status);
  }

  private handleRuntimeError(
    mode: Exclude<MotionControlMode, "off">,
    runtime: MotionModeRuntime,
    error: unknown,
  ) {
    if (this.activeRuntime !== runtime || this.output.mode !== mode) return;
    this.transition += 1;
    this.activeRuntime = null;
    runtime.destroy();
    const released = this.handDrag.grabbed;
    this.handDrag = idleHandDrag();
    this.output = {
      ...INITIAL_MOTION_CONTROL_UPDATE,
      mode: "off",
      grabReleased: released,
    };
    this.emitUpdate();
    this.emitStatus({ state: "error", message: "Motion tracking stopped unexpectedly.", error });
  }

  private disposeRuntime() {
    const runtime = this.activeRuntime;
    this.activeRuntime = null;
    runtime?.destroy();
  }

  private emitUpdate() {
    const snapshot = this.getSnapshot();
    for (const listener of this.updateListeners) {
      try {
        listener(snapshot);
      } catch (error) {
        console.error("MotionControl onUpdate callback failed.", error);
      }
    }
  }

  private emitStatus(status: RuntimeStatus) {
    this.status = { ...status, mode: this.output.mode };
    const snapshot = this.getStatus();
    for (const listener of this.statusListeners) {
      try {
        listener(snapshot);
      } catch (error) {
        console.error("MotionControl onStatus callback failed.", error);
      }
    }
  }
}
