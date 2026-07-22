import assert from "node:assert/strict";
import test from "node:test";
import { analyzeFace } from "../src/face-analysis.ts";
import { analyzeHand, type Landmark } from "../src/hand-analysis.ts";

function openHand() {
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6, z: 0 }));
  const points: Record<number, [number, number]> = {
    0: [0.5, 0.82], 1: [0.43, 0.7], 2: [0.35, 0.64], 3: [0.28, 0.58],
    4: [0.21, 0.52], 5: [0.38, 0.63], 6: [0.37, 0.49], 7: [0.36, 0.35],
    8: [0.35, 0.21], 9: [0.47, 0.6], 10: [0.47, 0.45], 11: [0.47, 0.3],
    12: [0.47, 0.15], 13: [0.56, 0.62], 14: [0.57, 0.48], 15: [0.58, 0.34],
    16: [0.59, 0.2], 17: [0.65, 0.66], 18: [0.68, 0.54], 19: [0.71, 0.42],
    20: [0.74, 0.3],
  };
  for (const [index, [x, y]] of Object.entries(points)) {
    hand[Number(index)] = { x, y, z: 0 };
  }
  return hand;
}

test("hand analysis detects pinch and returns normalized mirrored position", () => {
  const hand = openHand();
  hand[4] = { x: hand[8].x + 0.008, y: hand[8].y + 0.006, z: 0 };
  const result = analyzeHand(hand, {
    videoWidth: 1_000,
    videoHeight: 1_000,
    mirrorX: true,
  });
  assert.equal(result?.isPinching, true);
  assert.ok(result && result.position.x >= 0 && result.position.x <= 1);
  assert.ok(result && result.position.y >= 0 && result.position.y <= 1);
});

test("hand pinch activation and release thresholds provide configurable hysteresis", () => {
  const hand = openHand();
  hand[4] = { x: hand[8].x + 0.03, y: hand[8].y + 0.02, z: 0 };
  const sample = analyzeHand(hand, {
    videoWidth: 1_000,
    videoHeight: 1_000,
    mirrorX: false,
  });
  assert.ok(sample);

  const activationThreshold = sample.pinchRatio - 0.01;
  const releaseThreshold = sample.pinchRatio + 0.01;
  assert.equal(
    analyzeHand(hand, {
      videoWidth: 1_000,
      videoHeight: 1_000,
      wasPinching: false,
      pinchActivationThreshold: activationThreshold,
      pinchReleaseThreshold: releaseThreshold,
    })?.isPinching,
    false,
  );
  assert.equal(
    analyzeHand(hand, {
      videoWidth: 1_000,
      videoHeight: 1_000,
      wasPinching: true,
      pinchActivationThreshold: activationThreshold,
      pinchReleaseThreshold: releaseThreshold,
    })?.isPinching,
    true,
  );
});

test("hand analysis ignores hands too small for stable control", () => {
  const tiny = openHand().map((point) => ({
    x: 0.5 + (point.x - 0.5) * 0.08,
    y: 0.5 + (point.y - 0.5) * 0.08,
    z: 0,
  }));
  assert.equal(
    analyzeHand(tiny, { videoWidth: 1_000, videoHeight: 1_000 }),
    null,
  );
});

test("face analysis returns horizontal position, vertical position, and yaw", () => {
  const face = Array.from(
    { length: 264 },
    (): Landmark => ({ x: 0.5, y: 0.5 }),
  );
  face[33] = { x: 0.4, y: 0.44 };
  face[263] = { x: 0.6, y: 0.44 };
  face[1] = { x: 0.54, y: 0.56 };
  const result = analyzeFace(face, false);
  assert.ok(result);
  assert.ok(result.position.x > 0.5);
  assert.ok(result.position.y >= 0 && result.position.y <= 1);
  assert.ok(result.headYaw > 0 && result.headYaw <= 1);
});
