# NT Motion Control module

NT Motion Control is an original, framework-neutral browser interaction and
integration layer built on Google MediaPipe Tasks Vision. MediaPipe provides
the Hand and Face Landmarker runtime and pre-trained models. NT Motion Control
turns the resulting landmarks into normalized control data.

Copy this whole folder into a website or Emergent project, then connect the
built module to an existing destination control point. Keep the MediaPipe
model/runtime setup and NT Motion Control internals unchanged.

## Responsibility split

| Google MediaPipe Tasks Vision provides | NT Motion Control provides |
| --- | --- |
| Hand and face landmark detection runtime | Camera and mutually exclusive mode lifecycle |
| Pre-trained Hand and Face Landmarker models | Pinch/grab/drag/release logic and interaction state |
| Tasks Vision npm APIs and WASM runtime | Face-neutral calibration, smoothing, dead zones, and loss handling |
| Landmark output consumed by this module | Adapters, browser integration, packaging, examples, and workflow |

NT Motion Control does not create, train, or own the underlying MediaPipe
models. Face mode uses landmarks for motion control; it does not identify
people or perform facial recognition.

## Included in the copy-ready release

- `dist/index.js`: built ESM JavaScript
- `dist/index.d.ts` and supporting declarations
- original NT Motion Control TypeScript source and namespaced styles
- public carousel, video, CSS-variable, Three.js, and callback adapters
- bundled Google MediaPipe Hand and Face Landmarker task files for local serving
- all six version-matched WASM/loader files from
  `@mediapipe/tasks-vision` `0.10.35`
- the asset-copy script, copy-ready examples, AI-builder prompts,
  documentation, licenses, and third-party notices

The standalone demo, tests, package lock, development configs, and full
verification tooling live only in the GitHub repository and are intentionally
excluded from the release ZIP.

## Copy and install

1. Copy the complete folder into the destination project:

   ```text
   motion-control-module/
   ```

2. From the destination project root, install the one runtime dependency:

   ```bash
   npm install @mediapipe/tasks-vision@0.10.35
   ```

   This package supplies the Google MediaPipe Tasks Vision APIs and inference
   runtime; the built NT Motion Control ESM keeps it external. Keep this exact
   version because the bundled WASM files are byte-matched to `0.10.35`.

3. Copy the bundled MediaPipe browser assets to the destination's public
   directory:

   ```bash
   node motion-control-module/scripts/copy-assets.mjs
   ```

   The default destination is `public/motion-control/`:

   ```text
   public/motion-control/
   ├── models/
   │   ├── face_landmarker.task
   │   └── hand_landmarker.task
   └── wasm/
       └── six MediaPipe WASM/loader files
   ```

   A nested public mount works too:

   ```bash
   node motion-control-module/scripts/copy-assets.mjs public/apps/showcase/camera-input
   ```

   Use the matching browser URL, without the filesystem word `public`:
   `assetBaseUrl: "/apps/showcase/camera-input"`.

4. Import the built ESM entry from client/browser code:

   ```ts
   import {
     MotionControl,
     connectMotionCallback,
   } from "./motion-control-module/dist/index.js";

   const motion = new MotionControl({
     assetBaseUrl: "/motion-control",
   });

   const disconnect = connectMotionCallback(motion, (update) => {
     console.log(update.mode, update.x, update.y, update.headYaw);
   });

   // Choose a mode from an existing click or other user action.
   await motion.startHandMode();
   // Later, motion.startFaceMode() switches from Hand to Face if needed.
   motion.stop();                // Off: stops inference and camera tracks.

   disconnect();
   motion.destroy();
   ```

Camera access requires localhost or HTTPS. Importing the module and constructing
a controller do not request camera access or load a model. Those actions begin
only after `startHandMode()` or `startFaceMode()`.

## Public API

### `new MotionControl(options?)`

| Option | Default | Purpose |
| --- | --- | --- |
| `video` | internal hidden video | Optional webcam preview element |
| `assetBaseUrl` | `/motion-control` | Public URL containing bundled MediaPipe `models/` and `wasm/` |
| `wasmPath` | `<base>/wasm` | Explicit MediaPipe Tasks Vision WASM URL override |
| `handModelPath` | `<base>/models/hand_landmarker.task` | Explicit Google MediaPipe Hand Landmarker model URL |
| `faceModelPath` | `<base>/models/face_landmarker.task` | Explicit Google MediaPipe Face Landmarker model URL |
| `mirrorX` | `true` | Match horizontal tracking to a mirrored selfie preview |
| `smoothingSeconds` | `0.1` | Backward-compatible smoothing fallback for both modes |
| `handSmoothingSeconds` | shared value | Hand X/Y smoothing |
| `faceSmoothingSeconds` | shared value | Face X/Y smoothing |
| `yawSmoothingSeconds` | `0.14` | Face yaw smoothing |
| `handDeadZone` | `0.012` | Movement ignored after a hand grab begins |
| `faceDeadZone` | `0.026` | Movement ignored around face neutral |
| `handSensitivity` | `1` | Hand X and drag scale |
| `faceSensitivity` | `1` | Face X displacement scale |
| `invertHandX` | `false` | Reverse Hand control after mirroring |
| `invertFaceX` | `false` | Reverse Face X and yaw after mirroring |
| `pinchActivationThreshold` | `0.28` | Palm-relative distance that begins a pinch |
| `pinchReleaseThreshold` | `0.38` | Palm-relative distance that releases a pinch |
| `pinchConfirmationFrames` | `3` | Frames required to enter or leave stable pinch state |
| `maxHorizontalDragDelta` | `0.2` | Per-update normalized drag clamp |
| `handLossDelayMs` | `220` | Delay before a missing hand is released/reset |
| `faceLossDelayMs` | `220` | Delay before a missing face is reset |
| `cameraConstraints` | front camera, ideal 1280×720 | `getUserMedia` video constraints |
| `onUpdate` / `onStatus` | none | Initial callbacks |

The gap between `pinchActivationThreshold` and `pinchReleaseThreshold` is the
geometric pinch hysteresis. The release threshold is normalized internally so
it cannot be lower than the activation threshold.

### Methods

- `startHandMode(): Promise<void>` starts Hand only.
- `startFaceMode(): Promise<void>` stops Hand, then starts Face only.
- `calibrateFaceNeutral(): boolean` re-centers Face on its next detected frame.
- `stop(): void` switches Off and releases camera/inference resources.
- `destroy(): void` permanently stops the instance and removes owned resources.
- `onUpdate(callback): () => void` subscribes and immediately emits a snapshot.
- `onStatus(callback): () => void` subscribes to startup/runtime state.
- `getSnapshot()` and `getStatus()` return immutable copies.

Operational startup failures such as camera denial or missing model/WASM files
are contained, reported through `onStatus`, cleaned up, and returned to Off.
They do not escape as unhandled host-page rejections. Calling a start method on
an already destroyed controller remains a programmer error and rejects.

### Update output

| Field | Meaning |
| --- | --- |
| `mode` | `hand`, `face`, or `off` |
| `handDetected` / `faceDetected` | Detection state for the active tracker |
| `x`, `y` | Smoothed normalized control coordinates from `0` to `1` |
| `headYaw` | Approximate neutral-relative yaw from `-1` to `1`, or `null` |
| `pinch` | Stable hysteresis/confirmation pinch state |
| `grabStarted` | One-update pulse when a stable pinch begins |
| `dragging` | True while the pinch/grab remains held |
| `horizontalDragDelta` | Incremental normalized drag, clamped per update |
| `grabReleased` | Pulse on release, hand loss, Off, or mode switch |

Hand X/Y is available before a pinch. Interaction fields remain idle until a
stable pinch begins. The first hand/face frame seeds its smoother directly so a
stationary off-center hand or face does not drift from a synthetic 0.5 origin.

## Public adapters

All adapters take supplied objects/callbacks and return a disconnect function.
They register no mouse, touch, wheel, keyboard, selector, or render-loop logic.

| Adapter | Destination control point |
| --- | --- |
| `connectCarousel` | Existing relative/absolute carousel movement API |
| `connectVideoScrubbing` | Existing playback video's `currentTime` |
| `connectCssVariables` | CSS custom properties on a supplied element |
| `connectThreeObject` | Three.js-compatible object `rotation.y` |
| `connectThreeCallback` | Existing scene/controller rotation callback |
| `connectMotionCallback` | Raw `MotionControlUpdate` callback |

Copy-ready integrations are in [`examples/`](./examples/):

- [`carousel.ts`](./examples/carousel.ts)
- [`video.ts`](./examples/video.ts)
- [`css-hero.ts`](./examples/css-hero.ts) and
  [`css-hero.css`](./examples/css-hero.css)
- [`three.ts`](./examples/three.ts)
- [`raw-callback.ts`](./examples/raw-callback.ts)

Inspect the destination's existing control point first. Keep its current mouse,
touch, wheel, keyboard, playback, and render-loop code; add motion as another
input through one adapter or callback.

For Emergent and other AI builders, use
[`PROMPT_EXAMPLES.md`](./PROMPT_EXAMPLES.md). Those prompts explicitly keep
the MediaPipe setup and NT Motion Control internals unchanged.

## Optional preview and mode controls

Pass an existing video to display the webcam preview, and optionally mount the
namespaced control panel:

```ts
import {
  MotionControl,
  mountMotionControlPanel,
} from "./motion-control-module/dist/index.js";
import "./motion-control-module/styles/motion-control.css";

const preview = document.querySelector<HTMLVideoElement>("#motion-preview")!;
const panelHost = document.querySelector<HTMLElement>("#motion-modes")!;
const motion = new MotionControl({ video: preview });
const panel = mountMotionControlPanel(motion, panelHost);

// Destination teardown:
panel.destroy();
motion.destroy();
```

The stylesheet uses only `motion-control-*` selectors. The controller itself
requires no destination selector or HTML structure.

## Development and verification — GitHub repository checkout only

These commands apply to a full repository checkout. They are not available in
the copy-ready release ZIP, which intentionally excludes tests, the standalone
demo, package-lock metadata, development dependencies, and build configs.

Inside `motion-control-module/`:

```bash
npm ci
npm run verify
```

`verify` runs lint, creates the ESM/declaration build, type-checks source and
examples, runs unit/lifecycle/package tests, and builds the standalone demo.

Other commands:

```bash
npm run build       # dist/ library output
npm run dev         # standalone demo dev server
npm run build:demo  # demo-dist/ standalone demo output
```

The demo uses this module's own `assets/` as Vite's public directory. Google
MediaPipe Tasks Vision processes webcam frames locally in the browser. NT
Motion Control's original code does not upload or store camera frames and adds
no analytics or telemetry. The browser fetches the configured model and WASM
assets.

Google states that MediaPipe Tasks APIs may send performance and utilization
metrics. Review the
[MediaPipe Privacy Notice](https://github.com/google-ai-edge/mediapipe#privacy-notice)
and provide any disclosure or consent required for your deployment. Host-site
code, alternate runtime implementations, and other dependencies remain outside
NT Motion Control's privacy boundary.

## Troubleshooting

- **Camera permission is denied or no camera appears:** run on HTTPS or
  `localhost`, allow camera access in the browser, close other applications
  that exclusively hold the camera, and start Hand or Face from a user action.
- **A model or WASM request returns 404:** run the copy-assets script from the
  destination project root. `assetBaseUrl` is a browser URL and must not include
  the filesystem-only `public/` segment.
- **The site is mounted below `/`:** copy assets into the matching nested
  public directory and use the same nested browser URL. For example,
  `public/apps/showcase/camera-input` maps to
  `assetBaseUrl: "/apps/showcase/camera-input"`.
- **WASM fails to compile:** keep `@mediapipe/tasks-vision` pinned to `0.10.35`,
  recopy the included byte-matched WASM files, and serve `.wasm` responses as
  `application/wasm`.
- **The browser cannot resolve `@mediapipe/tasks-vision`:** import the module
  through the destination's bundler (Vite, Next.js, webpack, or equivalent)
  after installing the dependency. The ESM build intentionally leaves that
  dependency external.
- **The page keeps using the camera after navigation:** call the adapter's
  disconnect function and then `motion.destroy()` from the destination's
  teardown lifecycle.

Startup and inference failures are reported through `onStatus`, clean up the
active runtime, and return the module to Off without creating an unhandled host
page rejection.

## License

Original NT Motion Control code and documentation are available under the MIT
License in `LICENSE`.

The separately installed `@mediapipe/tasks-vision` npm runtime, bundled
MediaPipe WASM copies, and bundled Hand/Face Landmarker models retain their
upstream Apache-2.0 terms. See `THIRD_PARTY_NOTICES.md` and
`THIRD_PARTY_LICENSES/Apache-2.0.txt`.
