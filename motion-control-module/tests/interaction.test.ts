import assert from "node:assert/strict";
import test from "node:test";
import {
  idleHandDrag,
  updateFaceControl,
  updateHandInteraction,
} from "../src/interaction.ts";

test("Hand mode emits no interaction before pinch", () => {
  const result = updateHandInteraction(
    idleHandDrag(),
    { detected: true, pinch: false, x: 0.7 },
    0.012,
    0.2,
  );
  assert.equal(result.grabStarted, false);
  assert.equal(result.dragging, false);
  assert.equal(result.horizontalDragDelta, 0);
});

test("pinch starts grab, movement emits horizontal deltas, and release stops drag", () => {
  let result = updateHandInteraction(
    idleHandDrag(),
    { detected: true, pinch: true, x: 0.5 },
    0.012,
    0.2,
  );
  assert.equal(result.grabStarted, true);
  assert.equal(result.dragging, true);
  assert.equal(result.horizontalDragDelta, 0);

  result = updateHandInteraction(
    result.state,
    { detected: true, pinch: true, x: 0.508 },
    0.012,
    0.2,
  );
  assert.equal(result.horizontalDragDelta, 0);

  result = updateHandInteraction(
    result.state,
    { detected: true, pinch: true, x: 0.55 },
    0.012,
    0.2,
  );
  assert.ok(result.horizontalDragDelta > 0);

  result = updateHandInteraction(
    result.state,
    { detected: true, pinch: false, x: 0.55 },
    0.012,
    0.2,
  );
  assert.equal(result.grabReleased, true);
  assert.equal(result.dragging, false);
  assert.equal(result.horizontalDragDelta, 0);
});

test("hand loss releases an active grab", () => {
  const grabbed = updateHandInteraction(
    idleHandDrag(),
    { detected: true, pinch: true, x: 0.5 },
    0.012,
    0.2,
  );
  const lost = updateHandInteraction(
    grabbed.state,
    { detected: false, pinch: false, x: 0.5 },
    0.012,
    0.2,
  );
  assert.equal(lost.grabReleased, true);
  assert.equal(lost.dragging, false);
});

test("Face mode establishes neutral, applies a dead zone, and emits stable horizontal control", () => {
  let result = updateFaceControl({ neutralX: null }, true, 0.58, 0.026);
  assert.equal(result.x, 0.5);
  result = updateFaceControl(result.state, true, 0.59, 0.026);
  assert.equal(result.x, 0.5);
  result = updateFaceControl(result.state, true, 0.7, 0.026);
  assert.ok(result.x > 0.5);
  result = updateFaceControl(result.state, false, 0.7, 0.026);
  assert.equal(result.x, 0.5);
  assert.equal(result.state.neutralX, null);
});
