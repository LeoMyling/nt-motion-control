export type HandDragState = {
    grabbed: boolean;
    dragActivated: boolean;
    anchorX: number | null;
    lastX: number | null;
};
export type HandInteractionResult = {
    state: HandDragState;
    grabStarted: boolean;
    dragging: boolean;
    horizontalDragDelta: number;
    grabReleased: boolean;
};
export declare function idleHandDrag(): HandDragState;
export declare function updateHandInteraction(state: HandDragState, sample: {
    detected: boolean;
    pinch: boolean;
    x: number;
}, deadZone: number, maxDelta: number): HandInteractionResult;
export type FaceControlState = {
    neutralX: number | null;
};
export declare function updateFaceControl(state: FaceControlState, detected: boolean, x: number, deadZone: number): {
    state: FaceControlState;
    x: number;
};
export declare class BooleanStabilizer {
    private readonly confirmationFrames;
    private committed;
    private candidate;
    private frames;
    constructor(confirmationFrames: number);
    update(value: boolean): boolean;
    reset(): void;
}
//# sourceMappingURL=interaction.d.ts.map