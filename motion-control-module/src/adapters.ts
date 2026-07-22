import type { MotionControlUpdate } from "./types.js";

/** The small part of MotionControl required by every destination adapter. */
export type MotionUpdateSource = {
  onUpdate(callback: (update: MotionControlUpdate) => void): () => void;
};

export type CarouselControl = {
  /** Move by a signed fraction of the carousel's usable width. */
  moveBy(normalizedDelta: number): void;
  /** Set an optional absolute position in the range 0..1. */
  setNormalizedPosition?(position: number): void;
};

export type CarouselAdapterOptions = {
  /** Signed multiplier for hand drag. Use a negative value to invert it. */
  handSensitivity?: number;
  /** Absolute carousel position produced by the left edge of face control. */
  faceStart?: number;
  /** Absolute carousel position produced by the right edge of face control. */
  faceEnd?: number;
};

/** Connect motion updates to an existing carousel API without owning its inputs. */
export function connectCarousel(
  source: MotionUpdateSource,
  carousel: CarouselControl,
  options: CarouselAdapterOptions = {},
) {
  const handSensitivity = options.handSensitivity ?? 1;
  const faceStart = options.faceStart ?? 0;
  const faceEnd = options.faceEnd ?? 1;

  return source.onUpdate((update) => {
    if (update.mode === "hand" && update.horizontalDragDelta !== 0) {
      carousel.moveBy(update.horizontalDragDelta * handSensitivity);
    }
    if (update.mode === "face" && update.faceDetected) {
      carousel.setNormalizedPosition?.(
        faceStart + (faceEnd - faceStart) * clamp01(update.x),
      );
    }
  });
}

export type VideoScrubTarget = Pick<HTMLMediaElement, "currentTime" | "duration">;

export type VideoScrubAdapterOptions = {
  /** Fraction of the video's duration crossed by a full-width hand drag. */
  handSensitivity?: number;
  /** Normalized video position produced by the left edge of face control. */
  faceStart?: number;
  /** Normalized video position produced by the right edge of face control. */
  faceEnd?: number;
};

/** Scrub an existing video while leaving its native and custom controls intact. */
export function connectVideoScrubbing(
  source: MotionUpdateSource,
  video: VideoScrubTarget,
  options: VideoScrubAdapterOptions = {},
) {
  const handSensitivity = options.handSensitivity ?? 1;
  const faceStart = options.faceStart ?? 0;
  const faceEnd = options.faceEnd ?? 1;

  return source.onUpdate((update) => {
    const duration = finiteDuration(video.duration);
    if (duration === null) return;

    if (update.mode === "hand" && update.horizontalDragDelta !== 0) {
      video.currentTime = clamp(
        video.currentTime + update.horizontalDragDelta * duration * handSensitivity,
        0,
        duration,
      );
    }
    if (update.mode === "face" && update.faceDetected) {
      const normalized = faceStart + (faceEnd - faceStart) * clamp01(update.x);
      video.currentTime = clamp(normalized * duration, 0, duration);
    }
  });
}

export type CssVariableNames = {
  x: string;
  y: string;
  headYaw: string;
  horizontalDragDelta: string;
  detected: string;
  pinch: string;
  dragging: string;
  mode: string;
};

export type CssVariablesAdapterOptions = {
  /** Override any destination CSS custom-property name. */
  variables?: Partial<CssVariableNames>;
};

const DEFAULT_CSS_VARIABLES: CssVariableNames = {
  x: "--motion-x",
  y: "--motion-y",
  headYaw: "--motion-head-yaw",
  horizontalDragDelta: "--motion-drag-delta",
  detected: "--motion-detected",
  pinch: "--motion-pinch",
  dragging: "--motion-dragging",
  mode: "--motion-mode",
};

/** Publish motion state as unitless CSS custom properties on a supplied element. */
export function connectCssVariables(
  source: MotionUpdateSource,
  element: Pick<HTMLElement, "style">,
  options: CssVariablesAdapterOptions = {},
) {
  const variables = { ...DEFAULT_CSS_VARIABLES, ...options.variables };

  return source.onUpdate((update) => {
    const detected = update.handDetected || update.faceDetected;
    element.style.setProperty(variables.x, String(update.x));
    element.style.setProperty(variables.y, String(update.y));
    element.style.setProperty(variables.headYaw, String(update.headYaw ?? 0));
    element.style.setProperty(
      variables.horizontalDragDelta,
      String(update.horizontalDragDelta),
    );
    element.style.setProperty(variables.detected, detected ? "1" : "0");
    element.style.setProperty(variables.pinch, update.pinch ? "1" : "0");
    element.style.setProperty(variables.dragging, update.dragging ? "1" : "0");
    element.style.setProperty(variables.mode, update.mode);
  });
}

export type ThreeRotationObject = {
  rotation: { y: number };
};

export type ThreeRotationAdapterOptions = {
  /** Radians applied at headYaw = 1. */
  faceYawRadians?: number;
  /** Radians applied by a normalized hand drag delta of 1. */
  handDragRadians?: number;
  /** Absolute neutral Y rotation. Defaults to the object's initial rotation or 0. */
  neutralRotationY?: number;
};

export type ThreeRotationCallback = (
  rotationY: number,
  update: MotionControlUpdate,
) => void;

/** Control a Three.js-compatible object's Y rotation without creating a render loop. */
export function connectThreeObject(
  source: MotionUpdateSource,
  object: ThreeRotationObject,
  options: ThreeRotationAdapterOptions = {},
) {
  return connectThreeRotation(
    source,
    (rotationY) => {
      object.rotation.y = rotationY;
    },
    { ...options, neutralRotationY: options.neutralRotationY ?? object.rotation.y },
  );
}

/** Send calculated Three.js-compatible Y rotation to an existing scene callback. */
export function connectThreeCallback(
  source: MotionUpdateSource,
  callback: ThreeRotationCallback,
  options: ThreeRotationAdapterOptions = {},
) {
  return connectThreeRotation(source, callback, options);
}

/** Subscribe a raw destination callback through the same adapter-shaped API. */
export function connectMotionCallback(
  source: MotionUpdateSource,
  callback: (update: MotionControlUpdate) => void,
) {
  return source.onUpdate(callback);
}

function connectThreeRotation(
  source: MotionUpdateSource,
  apply: ThreeRotationCallback,
  options: ThreeRotationAdapterOptions,
) {
  const neutralRotationY = options.neutralRotationY ?? 0;
  const faceYawRadians = options.faceYawRadians ?? Math.PI * 0.25;
  const handDragRadians = options.handDragRadians ?? Math.PI;
  let rotationY = neutralRotationY;

  return source.onUpdate((update) => {
    if (
      update.mode === "face" &&
      update.faceDetected &&
      update.headYaw !== null
    ) {
      rotationY = neutralRotationY + update.headYaw * faceYawRadians;
      apply(rotationY, update);
    } else if (
      update.mode === "hand" &&
      update.horizontalDragDelta !== 0
    ) {
      rotationY += update.horizontalDragDelta * handDragRadians;
      apply(rotationY, update);
    }
  });
}

function finiteDuration(value: number) {
  return Number.isFinite(value) && value > 0 ? value : null;
}

function clamp01(value: number) {
  return clamp(value, 0, 1);
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
