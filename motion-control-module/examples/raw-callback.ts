import {
  connectMotionCallback,
  type MotionControl,
  type MotionControlUpdate,
} from "../dist/index.js";

/** Use this when the destination already exposes its own animation control point. */
export function connectMotionToCustomAnimation(
  motion: MotionControl,
  applyMotion: (update: MotionControlUpdate) => void,
) {
  return connectMotionCallback(motion, applyMotion);
}

// Call the returned function during teardown; do not edit NT Motion Control internals.
