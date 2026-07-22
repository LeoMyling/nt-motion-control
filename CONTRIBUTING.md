# Contributing

Thanks for helping improve NT Motion Control.

## Development

Use Node.js 22.13 or newer, then run:

```bash
cd motion-control-module
npm ci
npm run verify
git diff --exit-code -- dist
```

`verify` runs ESLint, rebuilds ESM and declarations, type-checks source and
examples, runs the automated test suite, and builds the standalone demo. The
final Git command confirms committed build output matches source.

Keep the module framework-neutral. Destination selectors, mouse/touch/wheel or
keyboard ownership, render loops, hosting adapters, and project-specific code
belong in the destination website rather than the tracker runtime.

## Changes

- Add or update tests for behavior changes.
- Keep `@mediapipe/tasks-vision` and bundled WASM assets on the same exact
  version.
- Do not commit generated `demo-dist/`, dependencies, recordings, caches,
  local paths, credentials, or copied public assets.
- Update documentation and `CHANGELOG.md` when public behavior changes.

By contributing, you agree that your contribution is licensed under the MIT
License.
