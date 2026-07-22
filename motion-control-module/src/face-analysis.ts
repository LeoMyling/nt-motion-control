import { clamp } from "./math.js";
import type { Landmark } from "./hand-analysis.js";

export type FaceAnalysis = {
  position: { x: number; y: number };
  /** Approximate normalized yaw derived from nose-to-eye geometry. */
  headYaw: number;
};

export function analyzeFace(
  landmarks: Landmark[],
  mirrorX = true,
): FaceAnalysis | null {
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const nose = landmarks[1];
  if (!leftEye || !rightEye || !nose) return null;

  const eyeMidpointX = (leftEye.x + rightEye.x) / 2;
  const eyeMidpointY = (leftEye.y + rightEye.y) / 2;
  const eyeDistance = Math.abs(rightEye.x - leftEye.x);
  if (eyeDistance < 0.015) return null;

  const noseOffset = nose.x - eyeMidpointX;
  const cameraX = clamp(eyeMidpointX + noseOffset * 0.65);
  const normalizedYaw = clamp((noseOffset / eyeDistance) * 2, -1, 1);

  return {
    position: {
      x: mirrorX ? 1 - cameraX : cameraX,
      y: clamp((eyeMidpointY + nose.y) / 2),
    },
    headYaw: mirrorX ? -normalizedYaw : normalizedYaw,
  };
}
