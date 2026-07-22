import assert from "node:assert/strict";
import test from "node:test";
import { CameraSession } from "../src/camera.ts";
import { MotionControl } from "../src/MotionControl.ts";
import type {
  MotionModeRuntime,
  MotionRuntimeContext,
  MotionRuntimeFactory,
} from "../src/types.ts";

class FakeRuntime implements MotionModeRuntime {
  destroyed = false;
  neutralCalibrations = 0;

  constructor(
    readonly context: MotionRuntimeContext,
    private readonly log: string[],
  ) {}

  async start() {
    this.log.push(`start:${this.context.mode}`);
    this.context.onStatus({ state: "running", message: `${this.context.mode} running` });
  }

  calibrateNeutral() {
    this.neutralCalibrations += 1;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.log.push(`destroy:${this.context.mode}`);
  }
}

class FakeFactory implements MotionRuntimeFactory {
  readonly runtimes: FakeRuntime[] = [];
  readonly log: string[] = [];

  create(context: MotionRuntimeContext) {
    const runtime = new FakeRuntime(context, this.log);
    this.runtimes.push(runtime);
    return runtime;
  }
}

function fakeVideo() {
  return {
    muted: false,
    autoplay: false,
    playsInline: false,
    dataset: {},
  } as unknown as HTMLVideoElement;
}

test("Hand and Face runtimes never run simultaneously, and Off stops control", async () => {
  const factory = new FakeFactory();
  const motion = new MotionControl({ video: fakeVideo(), runtimeFactory: factory });

  await motion.startHandMode();
  const hand = factory.runtimes[0];
  assert.equal(motion.getSnapshot().mode, "hand");
  assert.equal(hand.destroyed, false);

  await motion.startFaceMode();
  const face = factory.runtimes[1];
  assert.equal(hand.destroyed, true);
  assert.equal(face.destroyed, false);
  assert.deepEqual(factory.log, ["start:hand", "destroy:hand", "start:face"]);

  face.context.onFaceSample({ detected: true, x: 0.62, y: 0.48, headYaw: 0.2 });
  assert.equal(motion.getSnapshot().faceDetected, true);
  motion.stop();
  assert.equal(face.destroyed, true);
  assert.equal(motion.getSnapshot().mode, "off");
  assert.equal(motion.getSnapshot().faceDetected, false);
  motion.destroy();
});

test("Off, destroy, and mode switching pulse grabReleased only once", async () => {
  const actions = [
    {
      name: "Off",
      expectedMode: "off",
      run: async (motion: MotionControl) => motion.stop(),
    },
    {
      name: "destroy",
      expectedMode: "off",
      run: async (motion: MotionControl) => motion.destroy(),
    },
    {
      name: "Hand to Face",
      expectedMode: "face",
      run: async (motion: MotionControl) => motion.startFaceMode(),
    },
  ] as const;

  for (const action of actions) {
    let handContext: MotionRuntimeContext | undefined;
    const factory: MotionRuntimeFactory = {
      create(context) {
        if (context.mode === "hand") handContext = context;
        let destroyed = false;
        return {
          async start() {},
          destroy() {
            if (destroyed) return;
            destroyed = true;
            if (context.mode === "hand") {
              context.onHandSample({
                detected: false,
                x: 0.5,
                y: 0.5,
                pinch: false,
              });
            }
          },
        };
      },
    };
    const motion = new MotionControl({ video: fakeVideo(), runtimeFactory: factory });
    const updates: Array<{ mode: string; grabReleased: boolean }> = [];
    motion.onUpdate((update) => {
      updates.push({ mode: update.mode, grabReleased: update.grabReleased });
    });

    await motion.startHandMode();
    assert.ok(handContext, `${action.name}: Hand runtime was created`);
    handContext.onHandSample({
      detected: true,
      x: 0.6,
      y: 0.5,
      pinch: true,
    });
    assert.equal(motion.getSnapshot().grabStarted, true);
    updates.length = 0;

    await action.run(motion);
    assert.deepEqual(
      updates.filter((update) => update.grabReleased),
      [{ mode: action.expectedMode, grabReleased: true }],
      `${action.name}: release must be a single update pulse`,
    );
    if (action.name !== "destroy") motion.destroy();
  }
});

test("construction is lazy and tuning can scale or invert each mode", async () => {
  const factory = new FakeFactory();
  const motion = new MotionControl({
    video: fakeVideo(),
    runtimeFactory: factory,
    handSensitivity: 2,
    faceSensitivity: 2,
    invertHandX: true,
    invertFaceX: true,
  });

  assert.equal(factory.runtimes.length, 0);
  await motion.startHandMode();
  factory.runtimes[0].context.onHandSample({
    detected: true,
    x: 0.6,
    y: 0.4,
    pinch: false,
  });
  assert.ok(Math.abs(motion.getSnapshot().x - 0.3) < 1e-12);
  assert.equal(motion.calibrateFaceNeutral(), false);

  await motion.startFaceMode();
  const face = factory.runtimes[1];
  face.context.onFaceSample({
    detected: true,
    x: 0.6,
    y: 0.4,
    headYaw: 0.25,
  });
  assert.ok(Math.abs(motion.getSnapshot().x - 0.3) < 1e-12);
  assert.equal(motion.getSnapshot().headYaw, -0.25);
  assert.equal(motion.calibrateFaceNeutral(), true);
  assert.equal(face.neutralCalibrations, 1);
  motion.destroy();
});

test("throwing destination callbacks remain isolated from the host", async () => {
  const factory = new FakeFactory();
  const motion = new MotionControl({ video: fakeVideo(), runtimeFactory: factory });
  const originalConsoleError = console.error;
  const callbackErrors: unknown[][] = [];
  console.error = (...args: unknown[]) => callbackErrors.push(args);

  try {
    assert.doesNotThrow(() => motion.onUpdate(() => {
      throw new Error("destination update failed");
    }));
    assert.doesNotThrow(() => motion.onStatus(() => {
      throw new Error("destination status failed");
    }));

    let safeUpdates = 0;
    motion.onUpdate(() => {
      safeUpdates += 1;
    });
    await assert.doesNotReject(motion.startHandMode());
    assert.equal(motion.getSnapshot().mode, "hand");
    assert.ok(safeUpdates >= 2);
    assert.ok(callbackErrors.length >= 4);
  } finally {
    motion.destroy();
    console.error = originalConsoleError;
  }
});

test("nested asset base URLs resolve both model and WASM paths", async () => {
  const factory = new FakeFactory();
  const motion = new MotionControl({
    video: fakeVideo(),
    runtimeFactory: factory,
    assetBaseUrl: "/apps/showcase/public/camera-input/",
  });

  await motion.startHandMode();
  assert.equal(factory.runtimes[0].context.wasmPath, "/apps/showcase/public/camera-input/wasm");
  assert.equal(
    factory.runtimes[0].context.modelPath,
    "/apps/showcase/public/camera-input/models/hand_landmarker.task",
  );
  await motion.startFaceMode();
  assert.equal(
    factory.runtimes[1].context.modelPath,
    "/apps/showcase/public/camera-input/models/face_landmarker.task",
  );
  motion.destroy();
});

test("startup failures are contained, cleaned up, and leave consistent Off status", async () => {
  let runtime: FakeRuntime | undefined;
  const factory: MotionRuntimeFactory = {
    create(context) {
      runtime = new FakeRuntime(context, []);
      runtime.start = async () => {
        context.onStatus({
          state: "error",
          message: "Camera permission was denied.",
          error: new DOMException("Denied", "NotAllowedError"),
        });
        throw new DOMException("Denied", "NotAllowedError");
      };
      return runtime;
    },
  };
  const motion = new MotionControl({ video: fakeVideo(), runtimeFactory: factory });

  await assert.doesNotReject(motion.startHandMode());
  assert.equal(runtime?.destroyed, true);
  assert.equal(motion.getSnapshot().mode, "off");
  assert.equal(motion.getStatus().mode, "off");
  assert.equal(motion.getStatus().state, "error");
  assert.match(motion.getStatus().message, /permission was denied/i);
  motion.destroy();
});

test("destroy stops every camera track and clears the video stream", async () => {
  let stopCount = 0;
  let trackEndedListener: EventListenerOrEventListenerObject | null = null;
  let streamInactiveListener: EventListenerOrEventListenerObject | null = null;
  const track = {
    stop() { stopCount += 1; },
    addEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      trackEndedListener = listener;
    },
    removeEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      if (trackEndedListener === listener) trackEndedListener = null;
    },
  };
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
    addEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      streamInactiveListener = listener;
    },
    removeEventListener(_type: string, listener: EventListenerOrEventListenerObject) {
      if (streamInactiveListener === listener) streamInactiveListener = null;
    },
  } as unknown as MediaStream;
  const video = Object.assign(new EventTarget(), {
    readyState: 1,
    srcObject: null as MediaStream | null,
    play: async () => undefined,
  }) as unknown as HTMLVideoElement;
  const mediaDevices = {
    getUserMedia: async () => stream,
  } as Pick<MediaDevices, "getUserMedia">;
  const camera = new CameraSession(video, { facingMode: "user" }, () => undefined, mediaDevices);

  await camera.start();
  assert.equal(video.srcObject, stream);
  assert.ok(trackEndedListener);
  assert.ok(streamInactiveListener);
  camera.destroy();
  assert.equal(stopCount, 1);
  assert.equal(video.srcObject, null);
  assert.equal(trackEndedListener, null);
  assert.equal(streamInactiveListener, null);
});

test("camera startup can abort while browser video playback is pending", async () => {
  let stopCount = 0;
  const track = Object.assign(new EventTarget(), {
    stop() { stopCount += 1; },
  });
  const stream = Object.assign(new EventTarget(), {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  }) as unknown as MediaStream;
  let playbackStarted!: () => void;
  const playbackStarting = new Promise<void>((resolve) => {
    playbackStarted = resolve;
  });
  const video = Object.assign(new EventTarget(), {
    readyState: 1,
    srcObject: null as MediaStream | null,
    play: () => {
      playbackStarted();
      return new Promise<void>(() => undefined);
    },
  }) as unknown as HTMLVideoElement;
  const camera = new CameraSession(
    video,
    { facingMode: "user" },
    () => undefined,
    { getUserMedia: async () => stream } as Pick<MediaDevices, "getUserMedia">,
  );
  const abortController = new AbortController();
  const startup = camera.start(abortController.signal);
  await playbackStarting;
  abortController.abort();

  await assert.rejects(startup, { name: "AbortError" });
  camera.destroy();
  assert.equal(stopCount, 1);
  assert.equal(video.srcObject, null);
});
