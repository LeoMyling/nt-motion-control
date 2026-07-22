import { clamp } from "./math.js";

export type Landmark = {
  x: number;
  y: number;
  z?: number;
};

export type HandAnalysis = {
  isPinching: boolean;
  pinchRatio: number;
  position: { x: number; y: number };
};

export type AnalyzeHandOptions = {
  videoWidth: number;
  videoHeight: number;
  wasPinching?: boolean;
  mirrorX?: boolean;
  pinchActivationThreshold?: number;
  pinchReleaseThreshold?: number;
};

const LONG_FINGERS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
const PALM_POINTS = [0, 5, 9, 13, 17] as const;
export const DEFAULT_PINCH_ACTIVATION_THRESHOLD = 0.28;
export const DEFAULT_PINCH_RELEASE_THRESHOLD = 0.38;
const CURLED_STRAIGHTNESS = 0.68;
const MINIMUM_PALM_SCALE = 0.035;

type PixelPoint = { x: number; y: number; z: number };

function toPixelPoint(
  landmark: Landmark,
  videoWidth: number,
  videoHeight: number,
): PixelPoint {
  return {
    x: landmark.x * videoWidth,
    y: landmark.y * videoHeight,
    z: (landmark.z ?? 0) * videoWidth,
  };
}

function distance(a: PixelPoint, b: PixelPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function fingerStraightness(
  points: PixelPoint[],
  finger: (typeof LONG_FINGERS)[number],
) {
  const [mcp, pip, dip, tip] = finger;
  const directDistance = distance(points[mcp], points[tip]);
  const fingerLength =
    distance(points[mcp], points[pip]) +
    distance(points[pip], points[dip]) +
    distance(points[dip], points[tip]);
  return fingerLength > 0 ? directDistance / fingerLength : 0;
}

export function analyzeHand(
  landmarks: Landmark[],
  {
    videoWidth,
    videoHeight,
    wasPinching = false,
    mirrorX = true,
    pinchActivationThreshold = DEFAULT_PINCH_ACTIVATION_THRESHOLD,
    pinchReleaseThreshold = DEFAULT_PINCH_RELEASE_THRESHOLD,
  }: AnalyzeHandOptions,
): HandAnalysis | null {
  if (landmarks.length < 21 || videoWidth <= 0 || videoHeight <= 0) {
    return null;
  }

  const points = landmarks.map((landmark) =>
    toPixelPoint(landmark, videoWidth, videoHeight),
  );
  const palmScale =
    0.5 *
    (distance(points[0], points[9]) + distance(points[5], points[17]));

  if (palmScale < MINIMUM_PALM_SCALE * videoWidth) return null;

  const straightness = LONG_FINGERS.map((finger) =>
    fingerStraightness(points, finger),
  );
  const curledCount = straightness.filter(
    (value) => value < CURLED_STRAIGHTNESS,
  ).length;
  const strongFist = curledCount === 4;
  const pinchRatio = distance(points[4], points[8]) / palmScale;
  const pinchThreshold = wasPinching
    ? pinchReleaseThreshold
    : pinchActivationThreshold;
  const isPinching =
    !strongFist && straightness[0] > 0.52 && pinchRatio < pinchThreshold;

  const palmCenter = PALM_POINTS.reduce(
    (center, landmarkIndex) => ({
      x: center.x + landmarks[landmarkIndex].x / PALM_POINTS.length,
      y: center.y + landmarks[landmarkIndex].y / PALM_POINTS.length,
    }),
    { x: 0, y: 0 },
  );

  return {
    isPinching,
    pinchRatio,
    position: {
      x: clamp(mirrorX ? 1 - palmCenter.x : palmCenter.x),
      y: clamp(palmCenter.y),
    },
  };
}
