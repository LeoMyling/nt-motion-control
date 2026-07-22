import {
  connectThreeCallback,
  connectThreeObject,
  type MotionControl,
  type ThreeRotationObject,
} from "../dist/index.js";

/** Three.js Object3D instances satisfy this structural rotation type. */
export function connectMotionToThreeObject(
  motion: MotionControl,
  object: ThreeRotationObject,
) {
  return connectThreeObject(motion, object, {
    faceYawRadians: Math.PI * 0.3,
    handDragRadians: Math.PI,
  });
}

/** Use the callback form when an existing scene controller owns rotation state. */
export function connectMotionToThreeCallback(
  motion: MotionControl,
  setRotationY: (rotationY: number) => void,
) {
  return connectThreeCallback(motion, setRotationY);
}

// Keep requestAnimationFrame and renderer.render(...) in the destination's existing loop.
