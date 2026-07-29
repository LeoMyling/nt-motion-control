import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);
const moduleRoot = new URL("../", import.meta.url);
const visionEntry = new URL(import.meta.resolve("@mediapipe/tasks-vision"));
const typescriptEntry = new URL(import.meta.resolve("typescript"));

async function sha256(url: URL) {
  return createHash("sha256").update(await readFile(url)).digest("hex");
}

test("bundled Google MediaPipe models and version-matched WASM are included", async () => {
  const hand = new URL("assets/models/hand_landmarker.task", moduleRoot);
  const face = new URL("assets/models/face_landmarker.task", moduleRoot);
  assert.ok((await stat(hand)).size > 7_000_000);
  assert.ok((await stat(face)).size > 3_000_000);
  assert.equal(
    await sha256(hand),
    "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
  );
  assert.equal(
    await sha256(face),
    "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
  );

  const wasmFiles = (await readdir(new URL("assets/wasm/", moduleRoot))).sort();
  assert.deepEqual(wasmFiles, [
    "vision_wasm_internal.js",
    "vision_wasm_internal.wasm",
    "vision_wasm_module_internal.js",
    "vision_wasm_module_internal.wasm",
    "vision_wasm_nosimd_internal.js",
    "vision_wasm_nosimd_internal.wasm",
  ]);
  for (const file of wasmFiles) {
    assert.equal(
      await sha256(new URL(`assets/wasm/${file}`, moduleRoot)),
      await sha256(new URL(`./wasm/${file}`, visionEntry)),
    );
  }
});

test("asset-copy script produces the documented local URL tree", async () => {
  const temporaryRoot = await mkdtemp(join(tmpdir(), "motion-control-assets-"));
  try {
    const destination = join(temporaryRoot, "public", "motion-control");
    await execFileAsync(process.execPath, [
      fileURLToPath(new URL("scripts/copy-assets.mjs", moduleRoot)),
      destination,
    ]);
    assert.equal(
      await sha256(pathToFileURL(join(destination, "models/hand_landmarker.task"))),
      await sha256(new URL("assets/models/hand_landmarker.task", moduleRoot)),
    );
    assert.equal(
      await sha256(pathToFileURL(join(destination, "models/face_landmarker.task"))),
      await sha256(new URL("assets/models/face_landmarker.task", moduleRoot)),
    );
    for (const file of await readdir(new URL("assets/wasm/", moduleRoot))) {
      assert.equal(
        await sha256(pathToFileURL(join(destination, "wasm", file))),
        await sha256(new URL(`assets/wasm/${file}`, moduleRoot)),
      );
    }
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
});

test("package exports built ESM JavaScript and TypeScript declarations", async () => {
  const packageJson = JSON.parse(
    await readFile(new URL("package.json", moduleRoot), "utf8"),
  ) as {
    main: string;
    module: string;
    types: string;
    exports: { ".": { import: string; types: string } };
  };
  assert.equal(packageJson.main, "./dist/index.js");
  assert.equal(packageJson.module, "./dist/index.js");
  assert.equal(packageJson.types, "./dist/index.d.ts");
  assert.equal(packageJson.exports["."].import, "./dist/index.js");
  assert.equal(packageJson.exports["."].types, "./dist/index.d.ts");
  await access(new URL("dist/index.js", moduleRoot));
  await access(new URL("dist/index.d.ts", moduleRoot));

  const built = await import(new URL("dist/index.js", moduleRoot).href);
  assert.equal(typeof built.MotionControl, "function");
  assert.equal(typeof built.connectCarousel, "function");
  assert.equal(typeof built.connectVideoScrubbing, "function");
  assert.equal(typeof built.connectCssVariables, "function");
  assert.equal(typeof built.connectThreeObject, "function");
  assert.equal(typeof built.connectMotionCallback, "function");

  await execFileAsync(process.execPath, [
    fileURLToPath(new URL("../bin/tsc", typescriptEntry)),
    "--noEmit",
    "--target",
    "ES2022",
    "--module",
    "NodeNext",
    "--moduleResolution",
    "NodeNext",
    "--skipLibCheck",
    "false",
    fileURLToPath(new URL("dist/index.d.ts", moduleRoot)),
  ]);
});

test("importing built ESM never starts a camera", async () => {
  const entryUrl = new URL("dist/index.js", moduleRoot).href;
  const script = `
    let cameraCalls = 0;
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { mediaDevices: { getUserMedia() { cameraCalls += 1; } } },
    });
    await import(${JSON.stringify(entryUrl)});
    if (cameraCalls !== 0) throw new Error(\`Expected 0 camera calls, received \${cameraCalls}\`);
  `;
  await execFileAsync(process.execPath, ["--input-type=module", "--eval", script]);
});

test("public adapters do not own destination input, selectors, or render loops", async () => {
  const source = await readFile(new URL("src/adapters.ts", moduleRoot), "utf8");
  assert.doesNotMatch(
    source,
    /querySelector|addEventListener|preventDefault|requestAnimationFrame|renderer\.render/,
  );
});

test("runtime source has no website, hosting, bridge, selector, or custom-event coupling", async () => {
  const sourceFiles = [
    ...(await readdir(new URL("src/", moduleRoot))).map((file) => `src/${file}`),
    ...(await readdir(new URL("demo/", moduleRoot))).map((file) => `demo/${file}`),
    "scripts/copy-assets.mjs",
    "styles/motion-control.css",
  ];
  const source = (
    await Promise.all(sourceFiles.map((file) => readFile(new URL(file, moduleRoot), "utf8")))
  ).join("\n");
  assert.doesNotMatch(
    source,
    /dome:ready|gesture-bridge|applyScrollImpulse|data-namespace|worker\/index|hosting\.json/i,
  );
  assert.doesNotMatch(source, /https?:\/\//i);
});
