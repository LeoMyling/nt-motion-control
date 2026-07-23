export type MotionControlMode = "hand" | "face" | "off";

export type MotionControlState =
  | "idle"
  | "requesting"
  | "loading"
  | "running"
  | "error"
  | "destroyed";

export type MotionControlUpdate = {
  /** The single active input mode. */
  mode: MotionControlMode;
  handDetected: boolean;
  faceDetected: boolean;
  /** Smoothed, normalized control position in the range 0..1. */
  x: number;
  y: number;
  /** Approximate, normalized head yaw in the range -1..1, or null. */
  headYaw: number | null;
  pinch: boolean;
  /** True only on the update where a stable pinch begins. */
  grabStarted: boolean;
  /** True while the hand remains in a stable pinch/grab. */
  dragging: boolean;
  /** Incremental, normalized horizontal drag distance for this update. */
  horizontalDragDelta: number;
  /** True only on the update where a pinch/grab ends or is lost. */
  grabReleased: boolean;
};

export type MotionControlStatus = {
  mode: MotionControlMode;
  state: MotionControlState;
  message: string;
  error?: unknown;
};

export type MotionControlOptions = {
  /** Supply a video to show a preview; otherwise an internal hidden video is used. */
  video?: HTMLVideoElement;
  /** Base public URL containing bundled MediaPipe model and WASM assets. */
  assetBaseUrl?: string;
  /** Public URL containing Google MediaPipe Tasks Vision WASM files. */
  wasmPath?: string;
  /** Public URL for the Google MediaPipe Hand Landmarker model. */
  handModelPath?: string;
  /** Public URL for the Google MediaPipe Face Landmarker model. */
  faceModelPath?: string;
  /** Mirror horizontal controls to match a selfie preview. Default: true. */
  mirrorX?: boolean;
  cameraConstraints?: MediaTrackConstraints;
  /** Backward-compatible shared X/Y smoothing fallback for both modes. */
  smoothingSeconds?: number;
  handSmoothingSeconds?: number;
  faceSmoothingSeconds?: number;
  yawSmoothingSeconds?: number;
  handDeadZone?: number;
  faceDeadZone?: number;
  handSensitivity?: number;
  faceSensitivity?: number;
  invertHandX?: boolean;
  invertFaceX?: boolean;
  handLossDelayMs?: number;
  faceLossDelayMs?: number;
  /** Palm-relative ratio used to begin a pinch. Default: 0.28. */
  pinchActivationThreshold?: number;
  /** Palm-relative ratio used to release a pinch. Default: 0.38. */
  pinchReleaseThreshold?: number;
  pinchConfirmationFrames?: number;
  maxHorizontalDragDelta?: number;
  onUpdate?: (update: MotionControlUpdate) => void;
  onStatus?: (status: MotionControlStatus) => void;
  /** @internal Enables lifecycle tests and host-supplied runtime implementations. */
  runtimeFactory?: MotionRuntimeFactory;
};

export type HandRuntimeSample = {
  detected: boolean;
  x: number;
  y: number;
  pinch: boolean;
};

export type FaceRuntimeSample = {
  detected: boolean;
  x: number;
  y: number;
  headYaw: number | null;
};

export type RuntimeStatus = Omit<MotionControlStatus, "mode">;

export type MotionRuntimeContext = {
  mode: Exclude<MotionControlMode, "off">;
  video: HTMLVideoElement;
  wasmPath: string;
  modelPath: string;
  mirrorX: boolean;
  cameraConstraints: MediaTrackConstraints;
  smoothingSeconds: number;
  yawSmoothingSeconds: number;
  faceDeadZone: number;
  lossDelayMs: number;
  pinchActivationThreshold: number;
  pinchReleaseThreshold: number;
  pinchConfirmationFrames: number;
  onHandSample: (sample: HandRuntimeSample) => void;
  onFaceSample: (sample: FaceRuntimeSample) => void;
  onStatus: (status: RuntimeStatus) => void;
  onError: (error: unknown) => void;
};

export interface MotionModeRuntime {
  start(): Promise<void>;
  calibrateNeutral?(): void;
  destroy(): void;
}

export interface MotionRuntimeFactory {
  create(context: MotionRuntimeContext): MotionModeRuntime;
}

export const INITIAL_MOTION_CONTROL_UPDATE: MotionControlUpdate = {
  mode: "off",
  handDetected: false,
  faceDetected: false,
  x: 0.5,
  y: 0.5,
  headYaw: null,
  pinch: false,
  grabStarted: false,
  dragging: false,
  horizontalDragDelta: 0,
  grabReleased: false,
};
