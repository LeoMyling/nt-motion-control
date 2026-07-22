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
export declare function connectCarousel(source: MotionUpdateSource, carousel: CarouselControl, options?: CarouselAdapterOptions): () => void;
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
export declare function connectVideoScrubbing(source: MotionUpdateSource, video: VideoScrubTarget, options?: VideoScrubAdapterOptions): () => void;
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
/** Publish motion state as unitless CSS custom properties on a supplied element. */
export declare function connectCssVariables(source: MotionUpdateSource, element: Pick<HTMLElement, "style">, options?: CssVariablesAdapterOptions): () => void;
export type ThreeRotationObject = {
    rotation: {
        y: number;
    };
};
export type ThreeRotationAdapterOptions = {
    /** Radians applied at headYaw = 1. */
    faceYawRadians?: number;
    /** Radians applied by a normalized hand drag delta of 1. */
    handDragRadians?: number;
    /** Absolute neutral Y rotation. Defaults to the object's initial rotation or 0. */
    neutralRotationY?: number;
};
export type ThreeRotationCallback = (rotationY: number, update: MotionControlUpdate) => void;
/** Control a Three.js-compatible object's Y rotation without creating a render loop. */
export declare function connectThreeObject(source: MotionUpdateSource, object: ThreeRotationObject, options?: ThreeRotationAdapterOptions): () => void;
/** Send calculated Three.js-compatible Y rotation to an existing scene callback. */
export declare function connectThreeCallback(source: MotionUpdateSource, callback: ThreeRotationCallback, options?: ThreeRotationAdapterOptions): () => void;
/** Subscribe a raw destination callback through the same adapter-shaped API. */
export declare function connectMotionCallback(source: MotionUpdateSource, callback: (update: MotionControlUpdate) => void): () => void;
//# sourceMappingURL=adapters.d.ts.map