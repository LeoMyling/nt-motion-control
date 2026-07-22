import {
  connectVideoScrubbing,
  type MotionControl,
} from "../dist/index.js";

/** Pass the destination playback video, not the optional webcam-preview video. */
export function connectMotionToVideo(
  motion: MotionControl,
  playbackVideo: HTMLVideoElement,
) {
  return connectVideoScrubbing(motion, playbackVideo, {
    handSensitivity: 0.75,
    faceStart: 0,
    faceEnd: 1,
  });
}

// Native controls, play/pause logic, keyboard shortcuts, and touch remain active.
