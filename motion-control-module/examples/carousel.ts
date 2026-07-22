import {
  connectCarousel,
  type MotionControl,
} from "../dist/index.js";

/** Connect after inspecting which element currently owns carousel scrolling. */
export function connectMotionToCarousel(
  motion: MotionControl,
  scrollViewport: HTMLElement,
) {
  return connectCarousel(motion, {
    moveBy(normalizedDelta) {
      scrollViewport.scrollBy({
        left: normalizedDelta * scrollViewport.clientWidth,
        behavior: "auto",
      });
    },
    setNormalizedPosition(position) {
      const maximum = scrollViewport.scrollWidth - scrollViewport.clientWidth;
      scrollViewport.scrollLeft = position * Math.max(0, maximum);
    },
  });
}

// Existing mouse, touch, wheel, arrow, and pagination controls stay attached.
