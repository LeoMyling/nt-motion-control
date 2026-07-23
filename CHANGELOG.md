# Changelog

All notable changes to NT Motion Control are documented here.

## Unreleased

- Clarified the responsibility split between Google MediaPipe Tasks Vision and
  the original NT Motion Control interaction/integration layer.
- Separated MIT-licensed NT code from the Apache-2.0 npm runtime and bundled
  MediaPipe model/WASM assets, including source and hash provenance.
- Corrected release-archive descriptions and scoped local-processing/privacy
  language to distinguish camera frames from MediaPipe operational metrics.
- No runtime behavior changed.

## 1.0.0 - 2026-07-22

- Added mutually exclusive Hand, Face, and Off modes with complete teardown.
- Added smoothed control coordinates, face yaw, pinch hysteresis, grab/drag
  events, loss handling, and runtime failure isolation.
- Added carousel, video, CSS variable, Three.js, and raw callback adapters.
- Bundled Google MediaPipe Hand and Face Landmarker model files for local
  serving, plus version-matched MediaPipe `0.10.35` WASM assets.
- Added built ESM, TypeScript declarations, copy-ready examples, namespaced
  styles, the standalone demo, AI builder prompts, and asset-copy tooling.
- Added independent lint, build, typecheck, test, demo-build, packaging, and
  clean-consumer verification.
