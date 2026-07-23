# Third-party notices

The MIT License in [`LICENSE`](./LICENSE) applies to original NT Motion Control
code and documentation. It does not replace the upstream terms for the
dependency and bundled files listed below.

All MediaPipe components described here are distributed under the Apache
License 2.0. A complete copy is bundled at
[`THIRD_PARTY_LICENSES/Apache-2.0.txt`](./THIRD_PARTY_LICENSES/Apache-2.0.txt).

## npm runtime dependency

`@mediapipe/tasks-vision` `0.10.35` is installed separately through npm. It
supplies `HandLandmarker`, `FaceLandmarker`, `FilesetResolver`, and the
underlying landmark-detection/inference runtime. The NT Motion Control ESM
build imports this dependency; it does not bundle the package's JavaScript.

- Package: https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.35
- Project: https://github.com/google-ai-edge/mediapipe
- License: Apache-2.0

## Bundled MediaPipe WASM assets

The six files under `assets/wasm/` are unmodified, version-matched copies from
`@mediapipe/tasks-vision` `0.10.35`. They remain third-party MediaPipe files
under Apache-2.0.

| Bundled file | SHA-256 |
| --- | --- |
| `vision_wasm_internal.js` | `e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c` |
| `vision_wasm_internal.wasm` | `6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc` |
| `vision_wasm_module_internal.js` | `1f1d6215324a1fe62f6742d49a3db911170987ca18ad8c1b75f1a1c82acf2b44` |
| `vision_wasm_module_internal.wasm` | `617b8e0248dbd27e9d7ece4218004eae4cefb499196d1bb4fa0e3fef21708756` |
| `vision_wasm_nosimd_internal.js` | `438d1fe8ff7f4d946025bc211c291543c037d8a3785ed4eee60f1f521b236296` |
| `vision_wasm_nosimd_internal.wasm` | `8a3092d34c79d3f57e6ba8592105e8a90f6b07c27891ffecd14cca428bfd3e31` |

## Bundled MediaPipe models

The task files under `assets/models/` are Google's pre-trained MediaPipe
Landmarker model bundles. NT Motion Control did not create, train, modify, or
acquire ownership of these models. They remain third-party Google MediaPipe
files under Apache-2.0.

| Bundled file | Official Google source | SHA-256 | Model information |
| --- | --- | --- | --- |
| `hand_landmarker.task` | [Hand Landmarker float16 model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` | [Hand Tracking model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf) |
| `face_landmarker.task` | [Face Landmarker float16 model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` | [Face Mesh model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Face%20Mesh%20V2.pdf) and [Blendshape model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Blendshape%20V2.pdf) |

The SHA-256 values above identify the exact files distributed by this
repository. They are provenance checks, not additional license terms.
