import { applyDeadZone, clamp } from "./math.js";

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

export function idleHandDrag(): HandDragState {
  return {
    grabbed: false,
    dragActivated: false,
    anchorX: null,
    lastX: null,
  };
}

export function updateHandInteraction(
  state: HandDragState,
  sample: { detected: boolean; pinch: boolean; x: number },
  deadZone: number,
  maxDelta: number,
): HandInteractionResult {
  if (!sample.detected || !sample.pinch) {
    return {
      state: idleHandDrag(),
      grabStarted: false,
      dragging: false,
      horizontalDragDelta: 0,
      grabReleased: state.grabbed,
    };
  }

  if (!state.grabbed) {
    return {
      state: {
        grabbed: true,
        dragActivated: false,
        anchorX: sample.x,
        lastX: sample.x,
      },
      grabStarted: true,
      dragging: true,
      horizontalDragDelta: 0,
      grabReleased: false,
    };
  }

  const anchorX = state.anchorX ?? sample.x;
  if (!state.dragActivated) {
    const activeOffset = applyDeadZone(sample.x - anchorX, deadZone);
    if (activeOffset === 0) {
      return {
        state,
        grabStarted: false,
        dragging: true,
        horizontalDragDelta: 0,
        grabReleased: false,
      };
    }

    return {
      state: { ...state, dragActivated: true, lastX: sample.x },
      grabStarted: false,
      dragging: true,
      horizontalDragDelta: clamp(activeOffset, -maxDelta, maxDelta),
      grabReleased: false,
    };
  }

  const previousX = state.lastX ?? sample.x;
  return {
    state: { ...state, lastX: sample.x },
    grabStarted: false,
    dragging: true,
    horizontalDragDelta: clamp(sample.x - previousX, -maxDelta, maxDelta),
    grabReleased: false,
  };
}

export type FaceControlState = { neutralX: number | null };

export function updateFaceControl(
  state: FaceControlState,
  detected: boolean,
  x: number,
  deadZone: number,
) {
  if (!detected) return { state: { neutralX: null }, x: 0.5 };
  if (state.neutralX === null) {
    return { state: { neutralX: x }, x: 0.5 };
  }
  return {
    state,
    x: clamp(0.5 + applyDeadZone(x - state.neutralX, deadZone)),
  };
}

export class BooleanStabilizer {
  private committed = false;
  private candidate = false;
  private frames = 0;

  constructor(private readonly confirmationFrames: number) {}

  update(value: boolean) {
    if (value === this.committed) {
      this.candidate = value;
      this.frames = 0;
      return this.committed;
    }
    if (value === this.candidate) this.frames += 1;
    else {
      this.candidate = value;
      this.frames = 1;
    }
    if (this.frames >= this.confirmationFrames) {
      this.committed = value;
      this.frames = 0;
    }
    return this.committed;
  }

  reset() {
    this.committed = false;
    this.candidate = false;
    this.frames = 0;
  }
}
