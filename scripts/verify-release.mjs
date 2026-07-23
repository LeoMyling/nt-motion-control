import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import {
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = resolve(process.argv[2] ?? join(repoRoot, ".release-output"));
const releaseName = "NT_Motion_Control_v1.0";
const releaseRoot = join(outputRoot, releaseName);
const moduleRoot = join(releaseRoot, "motion-control-module");
const zipName = `${releaseName}.zip`;
const zipPath = join(outputRoot, zipName);
const checksumPath = `${zipPath}.sha256`;

async function walkFiles(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(child));
    if (entry.isFile()) files.push(child);
  }
  return files;
}

async function sha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

function sortedNames(entries) {
  return entries.map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
}

const releaseEntries = await readdir(releaseRoot, { withFileTypes: true });
assert.deepEqual(sortedNames(releaseEntries), [
  "MANIFEST.sha256",
  "motion-control-module",
  "README.md",
].sort((a, b) => a.localeCompare(b)));

const moduleEntries = await readdir(moduleRoot, { withFileTypes: true });
assert.deepEqual(sortedNames(moduleEntries), [
  "assets",
  "dist",
  "examples",
  "LICENSE",
  "package.json",
  "PROMPT_EXAMPLES.md",
  "README.md",
  "scripts",
  "src",
  "styles",
  "THIRD_PARTY_LICENSES",
  "THIRD_PARTY_NOTICES.md",
].sort((a, b) => a.localeCompare(b)));

const files = await walkFiles(releaseRoot);
const forbiddenPath = /(^|\/)(node_modules|demo|demo-dist|tests?|test-results|playwright-report|output|\.git|\.openai|\.wrangler|__MACOSX)(\/|$)|\.DS_Store$/i;
for (const path of files) {
  const portable = relative(releaseRoot, path).split(sep).join("/");
  assert.doesNotMatch(portable, forbiddenPath);
}

const textExtensions = new Set([
  ".css", ".html", ".js", ".json", ".map", ".md", ".mjs", ".ts", ".txt",
]);
const forbiddenText = /\/Users\/|file:\/\/\/Users\/|\.openai|\.wrangler|appgprj_|[A-Z0-9._%+-]+@(gmail|outlook|hotmail)\.com/i;
for (const path of files) {
  if (!textExtensions.has(extname(path))) continue;
  assert.doesNotMatch(await readFile(path, "utf8"), forbiddenText, path);
}

const packageJson = JSON.parse(await readFile(join(moduleRoot, "package.json"), "utf8"));
const sourcePackageJson = JSON.parse(
  await readFile(join(repoRoot, "motion-control-module", "package.json"), "utf8"),
);
assert.equal(packageJson.version, "1.0.0");
assert.equal(packageJson.license, "MIT");
assert.equal(packageJson.description, sourcePackageJson.description);
assert.equal(packageJson.dependencies["@mediapipe/tasks-vision"], "0.10.35");
assert.equal(packageJson.main, "./dist/index.js");
assert.equal(packageJson.types, "./dist/index.d.ts");

const quickStart = await readFile(join(releaseRoot, "README.md"), "utf8");
const moduleReadme = await readFile(join(moduleRoot, "README.md"), "utf8");
const thirdPartyNotices = await readFile(
  join(moduleRoot, "THIRD_PARTY_NOTICES.md"),
  "utf8",
);
const publicDocumentation = [quickStart, moduleReadme, thirdPartyNotices]
  .join("\n");

assert.match(quickStart, /original browser interaction and\s+integration layer/i);
assert.match(quickStart, /Google MediaPipe provides the Hand and Face Landmarker/i);
assert.match(moduleReadme, /Google MediaPipe Tasks Vision provides/);
assert.match(moduleReadme, /NT Motion Control provides/);
assert.match(thirdPartyNotices, /## npm runtime dependency/);
assert.match(thirdPartyNotices, /## Bundled MediaPipe WASM assets/);
assert.match(thirdPartyNotices, /## Bundled MediaPipe models/);
assert.match(thirdPartyNotices, /Apache\s+License 2\.0/);
assert.match(thirdPartyNotices, /hand_landmarker\/float16\/1\/hand_landmarker\.task/);
assert.match(thirdPartyNotices, /face_landmarker\/float16\/1\/face_landmarker\.task/);
assert.doesNotMatch(publicDocumentation, /no upload,\s*analytics,\s*or telemetry path/i);
assert.doesNotMatch(publicDocumentation, /motion-control models/i);

const expectedModelHashes = {
  "hand_landmarker.task":
    "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
  "face_landmarker.task":
    "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
};
for (const [file, expectedHash] of Object.entries(expectedModelHashes)) {
  assert.equal(await sha256(join(moduleRoot, "assets", "models", file)), expectedHash);
  assert.match(thirdPartyNotices, new RegExp(expectedHash));
}

const manifestLines = (await readFile(join(releaseRoot, "MANIFEST.sha256"), "utf8"))
  .trim()
  .split("\n");
const manifestedPaths = [];
for (const line of manifestLines) {
  const match = line.match(/^([a-f0-9]{64})  (.+)$/);
  assert.ok(match, `Invalid manifest line: ${line}`);
  const [, hash, portablePath] = match;
  const path = join(releaseRoot, ...portablePath.split("/"));
  assert.equal(await sha256(path), hash, portablePath);
  manifestedPaths.push(portablePath);
}
const expectedManifestPaths = files
  .map((path) => relative(releaseRoot, path).split(sep).join("/"))
  .filter((path) => path !== "MANIFEST.sha256")
  .sort();
assert.deepEqual(manifestedPaths.sort(), expectedManifestPaths);

const checksum = (await readFile(checksumPath, "utf8")).trim();
const checksumMatch = checksum.match(/^([a-f0-9]{64})  (.+)$/);
assert.ok(checksumMatch);
assert.equal(checksumMatch[2], zipName);
assert.equal(await sha256(zipPath), checksumMatch[1]);
await execFileAsync("unzip", ["-t", zipPath]);

const zipList = (await execFileAsync("unzip", ["-Z1", zipPath])).stdout
  .trim()
  .split("\n")
  .filter(Boolean)
  .sort();
const expectedZipList = files
  .map((path) => relative(outputRoot, path).split(sep).join("/"))
  .sort();
assert.deepEqual(zipList, expectedZipList);

const extractedRoot = join(outputRoot, "extracted");
await rm(extractedRoot, { recursive: true, force: true });
await mkdir(extractedRoot, { recursive: true });
await execFileAsync("unzip", ["-q", zipPath, "-d", extractedRoot]);
for (const path of files) {
  const portable = relative(outputRoot, path);
  assert.equal(await sha256(join(extractedRoot, portable)), await sha256(path), portable);
}

const consumerRoot = join(outputRoot, "clean-consumer");
await rm(consumerRoot, { recursive: true, force: true });
await mkdir(join(consumerRoot, "src"), { recursive: true });
await cp(moduleRoot, join(consumerRoot, "motion-control-module"), { recursive: true });
await writeFile(join(consumerRoot, "package.json"), `${JSON.stringify({
  name: "nt-motion-control-clean-consumer",
  private: true,
  type: "module",
  dependencies: {
    "@mediapipe/tasks-vision": "0.10.35",
    "motion-control-module": "file:./motion-control-module",
  },
  devDependencies: {
    typescript: "5.9.3",
    vite: "8.1.5",
  },
}, null, 2)}\n`);
await writeFile(join(consumerRoot, "tsconfig.json"), `${JSON.stringify({
  compilerOptions: {
    target: "ES2022",
    lib: ["DOM", "ES2022"],
    module: "NodeNext",
    moduleResolution: "NodeNext",
    strict: true,
    noEmit: true,
    skipLibCheck: false,
  },
  include: ["src/**/*.ts"],
}, null, 2)}\n`);
await writeFile(join(consumerRoot, "index.html"), `<!doctype html><html><body><script type="module" src="/src/main.ts"></script></body></html>\n`);
await writeFile(join(consumerRoot, "src/main.ts"), `
import {
  MotionControl,
  analyzeFace,
  analyzeHand,
  connectCarousel,
  connectCssVariables,
  connectMotionCallback,
  connectThreeCallback,
  connectThreeObject,
  connectVideoScrubbing,
  idleHandDrag,
  INITIAL_MOTION_CONTROL_UPDATE,
  mountMotionControlPanel,
  updateFaceControl,
  updateHandInteraction,
  type MotionControlUpdate,
} from "motion-control-module";

const publicApi = [
  MotionControl,
  analyzeFace,
  analyzeHand,
  connectCarousel,
  connectCssVariables,
  connectMotionCallback,
  connectThreeCallback,
  connectThreeObject,
  connectVideoScrubbing,
  idleHandDrag,
  INITIAL_MOTION_CONTROL_UPDATE,
  mountMotionControlPanel,
  updateFaceControl,
  updateHandInteraction,
];
const typedUpdate: MotionControlUpdate = INITIAL_MOTION_CONTROL_UPDATE;
document.body.dataset.exports = String(publicApi.length);
document.body.dataset.mode = typedUpdate.mode;
`);
await writeFile(join(consumerRoot, "consumer.mjs"), `
let cameraCalls = 0;
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { mediaDevices: { getUserMedia() { cameraCalls += 1; } } },
});
const fromPackage = await import("motion-control-module");
const fromRelative = await import("./motion-control-module/dist/index.js");
const expected = [
  "MotionControl", "analyzeFace", "analyzeHand", "connectCarousel",
  "connectCssVariables", "connectMotionCallback", "connectThreeCallback",
  "connectThreeObject", "connectVideoScrubbing", "idleHandDrag",
  "INITIAL_MOTION_CONTROL_UPDATE", "mountMotionControlPanel",
  "updateFaceControl", "updateHandInteraction",
];
for (const name of expected) {
  if (!(name in fromPackage) || !(name in fromRelative)) {
    throw new Error(\`Missing public export: \${name}\`);
  }
}
const video = { muted: false, autoplay: false, playsInline: false, dataset: {} };
const motion = new fromPackage.MotionControl({
  video,
  runtimeFactory: { create() { throw new Error("Runtime must stay lazy"); } },
});
if (cameraCalls !== 0) throw new Error(\`Camera started during import/construction: \${cameraCalls}\`);
motion.destroy();
console.log(\`Verified \${expected.length} exports with zero camera calls.\`);
`);

await execFileAsync("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], {
  cwd: consumerRoot,
});
await execFileAsync(process.execPath, ["consumer.mjs"], { cwd: consumerRoot });
await execFileAsync(join(consumerRoot, "node_modules", ".bin", "tsc"), ["--noEmit"], {
  cwd: consumerRoot,
});
await execFileAsync(join(consumerRoot, "node_modules", ".bin", "vite"), ["build"], {
  cwd: consumerRoot,
});

const nestedAssets = join(consumerRoot, "public", "apps", "showcase", "camera-input");
await execFileAsync(process.execPath, [
  join(consumerRoot, "motion-control-module", "scripts", "copy-assets.mjs"),
  nestedAssets,
], { cwd: consumerRoot });
const assetFiles = [
  "models/face_landmarker.task",
  "models/hand_landmarker.task",
  "wasm/vision_wasm_internal.js",
  "wasm/vision_wasm_internal.wasm",
  "wasm/vision_wasm_module_internal.js",
  "wasm/vision_wasm_module_internal.wasm",
  "wasm/vision_wasm_nosimd_internal.js",
  "wasm/vision_wasm_nosimd_internal.wasm",
];
for (const file of assetFiles) {
  assert.equal(
    await sha256(join(nestedAssets, ...file.split("/"))),
    await sha256(join(moduleRoot, "assets", ...file.split("/"))),
    file,
  );
}

const smokeDirectory = join(consumerRoot, "public", "apps", "showcase");
await mkdir(smokeDirectory, { recursive: true });
await writeFile(join(smokeDirectory, "asset-smoke.html"), `<!doctype html>
<html><head><link rel="icon" href="data:,"></head><body data-status="loading">Loading nested motion assets…<script type="module">
const files = ${JSON.stringify(assetFiles)};
const results = await Promise.all(files.map(async (file) => {
  const response = await fetch(\`/apps/showcase/camera-input/\${file}\`);
  return { file, ok: response.ok, status: response.status, type: response.headers.get("content-type"), bytes: (await response.arrayBuffer()).byteLength };
}));
window.__motionAssetSmoke = results;
document.body.dataset.status = results.every((result) => result.ok && result.bytes > 0) ? "passed" : "failed";
document.body.textContent = JSON.stringify(results);
</script></body></html>\n`);

const publicRoot = join(consumerRoot, "public");
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const requested = resolve(publicRoot, `.${pathname}`);
    assert.ok(requested === publicRoot || requested.startsWith(`${publicRoot}${sep}`));
    const body = await readFile(requested);
    const extension = extname(requested);
    const contentType = extension === ".wasm"
      ? "application/wasm"
      : extension === ".js"
        ? "text/javascript"
        : extension === ".html"
          ? "text/html; charset=utf-8"
          : "application/octet-stream";
    response.writeHead(200, { "content-type": contentType });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
try {
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  for (const file of assetFiles) {
    const response = await fetch(`http://127.0.0.1:${address.port}/apps/showcase/camera-input/${file}`);
    assert.equal(response.status, 200, file);
    if (file.endsWith(".wasm")) {
      assert.equal(response.headers.get("content-type"), "application/wasm", file);
    }
    assert.ok((await response.arrayBuffer()).byteLength > 0, file);
  }
} finally {
  await new Promise((resolveClose, rejectClose) => server.close((error) => {
    if (error) rejectClose(error);
    else resolveClose();
  }));
}

console.log(`Verified customer tree, manifest, ZIP, clean package imports, declarations, bundle, and nested assets.`);
console.log(`Browser smoke page: ${pathToFileURL(join(smokeDirectory, "asset-smoke.html")).href}`);
