import {
  connectCssVariables,
  type MotionControl,
} from "../dist/index.js";

/** Publish values on the hero that already owns the destination CSS effect. */
export function connectMotionToCssHero(
  motion: MotionControl,
  hero: HTMLElement,
) {
  return connectCssVariables(motion, hero, {
    variables: {
      x: "--hero-motion-x",
      y: "--hero-motion-y",
      headYaw: "--hero-motion-yaw",
      detected: "--hero-motion-detected",
    },
  });
}
