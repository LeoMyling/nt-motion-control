import assert from "node:assert/strict";
import test from "node:test";
import {
  connectCarousel,
  connectCssVariables,
  connectMotionCallback,
  connectThreeCallback,
  connectThreeObject,
  connectVideoScrubbing,
  type MotionUpdateSource,
} from "../src/adapters.ts";
import {
  INITIAL_MOTION_CONTROL_UPDATE,
  type MotionControlUpdate,
} from "../src/types.ts";

class FakeMotionSource implements MotionUpdateSource {
  private readonly listeners = new Set<(update: MotionControlUpdate) => void>();

  onUpdate(callback: (update: MotionControlUpdate) => void) {
    this.listeners.add(callback);
    callback({ ...INITIAL_MOTION_CONTROL_UPDATE });
    return () => {
      this.listeners.delete(callback);
    };
  }

  emit(update: Partial<MotionControlUpdate>) {
    const snapshot = { ...INITIAL_MOTION_CONTROL_UPDATE, ...update };
    for (const listener of this.listeners) listener(snapshot);
  }
}

test("carousel adapter maps hand deltas and face position without owning input", () => {
  const source = new FakeMotionSource();
  const moves: number[] = [];
  const positions: number[] = [];
  const disconnect = connectCarousel(
    source,
    {
      moveBy: (delta) => moves.push(delta),
      setNormalizedPosition: (position) => positions.push(position),
    },
    { handSensitivity: -2, faceStart: 0.8, faceEnd: 0.2 },
  );

  source.emit({ mode: "hand", horizontalDragDelta: 0.1, dragging: true });
  source.emit({ mode: "face", faceDetected: true, x: 0.25 });
  assert.deepEqual(moves, [-0.2]);
  assert.deepEqual(positions, [0.65]);

  disconnect();
  source.emit({ mode: "hand", horizontalDragDelta: 0.2, dragging: true });
  assert.deepEqual(moves, [-0.2]);
});

test("video adapter scrubs, clamps, and waits for a finite duration", () => {
  const source = new FakeMotionSource();
  const video = { currentTime: 8, duration: Number.NaN };
  connectVideoScrubbing(source, video, { handSensitivity: 0.5 });

  source.emit({ mode: "hand", horizontalDragDelta: 0.5, dragging: true });
  assert.equal(video.currentTime, 8);

  video.duration = 20;
  source.emit({ mode: "hand", horizontalDragDelta: 0.5, dragging: true });
  assert.equal(video.currentTime, 13);
  source.emit({ mode: "face", faceDetected: true, x: 1 });
  assert.equal(video.currentTime, 20);
  source.emit({ mode: "hand", horizontalDragDelta: 0.5, dragging: true });
  assert.equal(video.currentTime, 20);
});

test("CSS adapter publishes normalized state under configurable variable names", () => {
  const source = new FakeMotionSource();
  const values = new Map<string, string>();
  const element = {
    style: {
      setProperty(name: string, value: string) {
        values.set(name, value);
      },
    },
  } as unknown as Pick<HTMLElement, "style">;

  connectCssVariables(source, element, {
    variables: { x: "--hero-x", headYaw: "--hero-yaw" },
  });
  source.emit({
    mode: "face",
    faceDetected: true,
    x: 0.75,
    y: 0.4,
    headYaw: -0.2,
  });

  assert.equal(values.get("--hero-x"), "0.75");
  assert.equal(values.get("--hero-yaw"), "-0.2");
  assert.equal(values.get("--motion-y"), "0.4");
  assert.equal(values.get("--motion-detected"), "1");
  assert.equal(values.get("--motion-mode"), "face");
});

test("Three adapters update objects or callbacks without scheduling a render loop", () => {
  const source = new FakeMotionSource();
  const object = { rotation: { y: 1 } };
  connectThreeObject(source, object, {
    faceYawRadians: 2,
    handDragRadians: 4,
  });

  source.emit({ mode: "face", faceDetected: true, headYaw: 0.25 });
  assert.equal(object.rotation.y, 1.5);
  source.emit({ mode: "hand", dragging: true, horizontalDragDelta: -0.1 });
  assert.equal(object.rotation.y, 1.1);

  const rotations: number[] = [];
  connectThreeCallback(
    source,
    (rotationY) => rotations.push(rotationY),
    { neutralRotationY: 0.5, faceYawRadians: 1 },
  );
  source.emit({ mode: "face", faceDetected: true, headYaw: -0.25 });
  assert.deepEqual(rotations, [0.25]);
});

test("generic callback adapter passes updates through and disconnects", () => {
  const source = new FakeMotionSource();
  const modes: string[] = [];
  const disconnect = connectMotionCallback(source, (update) => {
    modes.push(update.mode);
  });

  source.emit({ mode: "hand", handDetected: true });
  disconnect();
  source.emit({ mode: "face", faceDetected: true });
  assert.deepEqual(modes, ["off", "hand"]);
});
