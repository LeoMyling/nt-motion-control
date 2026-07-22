import type { MotionControl } from "../src/index";

/** Map hand drag or face X to an element's CSS transform. */
export function connectCssTransform(
  controller: MotionControl,
  element: HTMLElement,
) {
  let xPixels = 0;
  return controller.onUpdate((update) => {
    if (update.mode === "hand" && update.dragging) {
      xPixels += update.horizontalDragDelta * element.parentElement!.clientWidth;
    } else if (update.mode === "face" && update.faceDetected) {
      xPixels = (update.x - 0.5) * element.parentElement!.clientWidth;
    }
    element.style.setProperty("--motion-demo-x", `${xPixels}px`);
  });
}
