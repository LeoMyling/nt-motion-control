# NT Motion Control

NT Motion Control is a framework-neutral browser module that turns local
MediaPipe hand and face tracking into normalized controls for carousels,
video, CSS effects, Three.js scenes, and custom callbacks.

The release is intentionally self-contained: models and version-matched WASM
assets are served by the destination website, webcam frames stay in the
browser, and importing the module never starts a camera.

## Start here

The reusable product lives in [`motion-control-module/`](./motion-control-module/).
Its README contains the full API, setup instructions, nested-path guidance,
troubleshooting, and teardown requirements.

```bash
cd motion-control-module
npm ci
npm run verify
```

The standalone Hand/Face/Off demo source is owned by
`motion-control-module/demo/`. Build it with `npm run build:demo`; generated
`demo-dist/` output is intentionally not committed.

## Customer download

GitHub Release `v1.0` provides `NT_Motion_Control_v1.0.zip` and its SHA-256
checksum. The ZIP contains only the copy-ready module and a concise quick-start
guide. It excludes tests, build tooling, caches, hosted-site files, internal
audits, and the original playground.

The package includes:

- reusable TypeScript source and built ESM output;
- TypeScript declarations and source maps;
- Hand and Face Landmarker model files;
- all six MediaPipe `0.10.35` WASM/loader files;
- carousel, video, CSS, Three.js, and raw-callback examples;
- namespaced styles, the asset-copy script, setup/troubleshooting docs, AI
  builder prompts, MIT licensing, and third-party attribution.

## Repository boundary

This repository was created independently from the development playground. It
does not include the old hand-only implementation, Next/Cloudflare/database
scaffolding, hosted-site metadata, generated asset copies, or prior Git
history. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for development checks and
[`SECURITY.md`](./SECURITY.md) for private vulnerability reporting.

## License

NT Motion Control is licensed under the [MIT License](./LICENSE). MediaPipe and
the bundled model/WASM assets retain their upstream terms; see
[`motion-control-module/THIRD_PARTY_NOTICES.md`](./motion-control-module/THIRD_PARTY_NOTICES.md).
