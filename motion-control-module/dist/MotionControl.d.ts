import { type MotionControlMode, type MotionControlOptions, type MotionControlStatus, type MotionControlUpdate } from "./types.js";
export declare class MotionControl {
    private readonly options;
    private readonly updateListeners;
    private readonly statusListeners;
    private output;
    private status;
    private activeRuntime;
    private handDrag;
    private transition;
    private destroyed;
    constructor(options?: MotionControlOptions);
    startHandMode(): Promise<void>;
    startFaceMode(): Promise<void>;
    stop(): void;
    destroy(): void;
    onUpdate(callback: (update: MotionControlUpdate) => void): () => boolean;
    onStatus(callback: (status: MotionControlStatus) => void): () => boolean;
    getSnapshot(): {
        mode: MotionControlMode;
        handDetected: boolean;
        faceDetected: boolean;
        x: number;
        y: number;
        headYaw: number | null;
        pinch: boolean;
        grabStarted: boolean;
        dragging: boolean;
        horizontalDragDelta: number;
        grabReleased: boolean;
    };
    getStatus(): {
        mode: MotionControlMode;
        state: import("./types.js").MotionControlState;
        message: string;
        error?: unknown;
    };
    /** Re-center Face mode on the next detected frame. */
    calibrateFaceNeutral(): boolean;
    private startMode;
    private handleHandSample;
    private handleFaceSample;
    private handleRuntimeStatus;
    private handleRuntimeError;
    private disposeRuntime;
    private emitUpdate;
    private emitStatus;
}
//# sourceMappingURL=MotionControl.d.ts.map