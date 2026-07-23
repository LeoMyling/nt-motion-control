# NT Motion Control

NT Motion Control is an original, framework-neutral browser interaction and
integration layer built on Google MediaPipe Tasks Vision. MediaPipe supplies
the on-device Hand and Face Landmarker runtime and pre-trained models; NT
Motion Control turns the resulting landmarks into normalized controls for
carousels, video, CSS effects, Three.js scenes, and custom callbacks.

NT Motion Control provides the camera and mode lifecycle,
pinch/grab/drag/release logic, face-neutral calibration, smoothing, dead zones,
loss handling, interaction state machine, adapters, packaging, examples, and
integration workflow. It does not create, train, or own the underlying
MediaPipe models.

The package declares `@mediapipe/tasks-vision` `0.10.35` as its runtime
dependency and bundles version-matched MediaPipe model and WASM assets for
self-hosting. Camera frames are processed locally in the browser. Importing the
module never starts a camera.

## Architecture

```text
Google MediaPipe Tasks Vision (Apache-2.0)
runtime + pre-trained Hand/Face Landmarker models
                         │
                         ▼
               Hand & face landmarks
                         │
                         ▼
               NT Motion Control (MIT)
               • Camera and mode lifecycle
               • Pinch / grab / drag / release
               • Face-neutral calibration
               • Smoothing and dead zones
               • Interaction state machine
               • Loss handling
               • Adapters and browser integration
               • Packaging and examples
               • Emergent / AI-builder workflow
```

Pinch, grab, drag, and release states are computed by NT Motion Control from
MediaPipe hand landmarks; they are not outputs of a custom-trained gesture
model. Face mode performs landmark-based motion control and does not identify
people or perform facial recognition.

## Start here

The reusable product lives in [`motion-control-module/`](./motion-control-module/).
Its README contains the full API, setup instructions, nested-path guidance,
troubleshooting, and teardown requirements.

```bash
cd motion-control-module
npm ci
npm run verify
```

The standalone Hand/Face/Off demo source lives in
`motion-control-module/demo/`. Build it with `npm run build:demo`; generated
`demo-dist/` output is intentionally not committed.

## Release download

GitHub Release `v1.0` provides `NT_Motion_Control_v1.0.zip` and its SHA-256
checksum. The ZIP contains only the copy-ready module and a concise quick-start
guide. It excludes tests, build tooling, caches, hosted-site files, internal
audits, and the original playground.

The package includes:

- original NT Motion Control TypeScript source and built ESM output;
- TypeScript declarations and source maps;
- bundled Google MediaPipe Hand and Face Landmarker model files;
- all six version-matched MediaPipe `0.10.35` WASM/loader files;
- carousel, video, CSS, Three.js, and raw-callback examples;
- namespaced styles, the asset-copy script, setup/troubleshooting docs, AI
  builder prompts, the MIT license for original NT code, and Apache-2.0
  licensing and attribution for MediaPipe components.

## Repository boundary

This repository was created independently from the development playground. It
does not include the old hand-only implementation, Next/Cloudflare/database
scaffolding, hosted-site metadata, generated asset copies, or prior Git
history. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for development checks and
[`SECURITY.md`](./SECURITY.md) for private vulnerability reporting.

## License

Original NT Motion Control code and documentation are licensed under the
[MIT License](./LICENSE). The separately installed `@mediapipe/tasks-vision`
npm runtime, bundled MediaPipe WASM copies, and bundled Hand/Face Landmarker
models retain their upstream Apache-2.0 terms; see
[`motion-control-module/THIRD_PARTY_NOTICES.md`](./motion-control-module/THIRD_PARTY_NOTICES.md).

## Local processing and privacy

Google states that MediaPipe Tasks processes image and video input on-device,
so camera frames stay in the browser. NT Motion Control's original code does
not upload or store camera frames and adds no analytics or telemetry.
MediaPipe Tasks APIs may send performance and utilization metrics to Google;
review the [MediaPipe Privacy Notice](https://github.com/google-ai-edge/mediapipe#privacy-notice)
and provide any disclosure or consent required for your deployment. Host-site
code and other dependencies remain outside NT Motion Control's privacy
boundary.
