import { createHash } from "node:crypto";
import {
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = resolve(process.argv[2] ?? join(repoRoot, ".release-output"));
const releaseName = "NT_Motion_Control_v1.0";
const moduleSource = join(repoRoot, "motion-control-module");
const releaseRoot = join(outputRoot, releaseName);
const moduleTarget = join(releaseRoot, "motion-control-module");
const zipName = `${releaseName}.zip`;
const zipPath = join(outputRoot, zipName);
const checksumPath = `${zipPath}.sha256`;
const normalizedTime = new Date("2026-01-01T00:00:00.000Z");

const moduleDirectories = [
  "assets",
  "dist",
  "examples",
  "scripts",
  "src",
  "styles",
  "THIRD_PARTY_LICENSES",
];
const moduleFiles = [
  "LICENSE",
  "PROMPT_EXAMPLES.md",
  "README.md",
  "THIRD_PARTY_NOTICES.md",
];

async function walk(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const paths = [];
  for (const entry of entries) {
    const child = join(path, entry.name);
    paths.push(child);
    if (entry.isDirectory()) paths.push(...await walk(child));
  }
  return paths;
}

async function sha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

await rm(outputRoot, { recursive: true, force: true });
await mkdir(moduleTarget, { recursive: true });

for (const directory of moduleDirectories) {
  await cp(join(moduleSource, directory), join(moduleTarget, directory), {
    recursive: true,
  });
}
for (const file of moduleFiles) {
  await cp(join(moduleSource, file), join(moduleTarget, file));
}

const sourcePackage = JSON.parse(
  await readFile(join(moduleSource, "package.json"), "utf8"),
);
const releasePackage = {
  name: sourcePackage.name,
  version: sourcePackage.version,
  description: sourcePackage.description,
  private: true,
  type: sourcePackage.type,
  engines: sourcePackage.engines,
  license: sourcePackage.license,
  repository: sourcePackage.repository,
  homepage: sourcePackage.homepage,
  bugs: sourcePackage.bugs,
  scripts: {
    "copy:assets": "node scripts/copy-assets.mjs",
  },
  main: sourcePackage.main,
  module: sourcePackage.module,
  types: sourcePackage.types,
  exports: sourcePackage.exports,
  sideEffects: sourcePackage.sideEffects,
  dependencies: sourcePackage.dependencies,
};
await writeFile(
  join(moduleTarget, "package.json"),
  `${JSON.stringify(releasePackage, null, 2)}\n`,
);

await writeFile(join(releaseRoot, "README.md"), `# NT Motion Control v1.0 — Quick Start

This download contains NT Motion Control, an original browser interaction and
integration layer built on Google MediaPipe Tasks Vision.

Google MediaPipe provides the Hand and Face Landmarker runtime and pre-trained
models that produce landmarks. NT Motion Control turns those landmarks into
site controls and provides the camera/mode lifecycle, face-neutral calibration,
smoothing, dead zones, pinch/grab/drag/release state, loss handling, adapters,
packaging, examples, and integration workflow.

Camera frames are processed locally in the browser. NT Motion Control's
original code does not upload or store camera frames and adds no analytics or
telemetry. Google states that MediaPipe Tasks APIs may send performance and
utilization metrics; review the MediaPipe Privacy Notice:
https://github.com/google-ai-edge/mediapipe#privacy-notice

## Install

1. Copy the complete \`motion-control-module/\` folder into your website or
   Emergent project.
2. From the destination project root, install the exact runtime dependency:

   \`\`\`bash
   npm install @mediapipe/tasks-vision@0.10.35
   \`\`\`

3. Copy the bundled Google MediaPipe Landmarker models and version-matched WASM
   files into the site's public directory:

   \`\`\`bash
   node motion-control-module/scripts/copy-assets.mjs
   \`\`\`

   For a nested mount, pass its public filesystem destination:

   \`\`\`bash
   node motion-control-module/scripts/copy-assets.mjs public/apps/showcase/camera-input
   \`\`\`

   Then configure the browser URL without the word \`public\`:
   \`assetBaseUrl: "/apps/showcase/camera-input"\`.

4. Import from \`motion-control-module/dist/index.js\`. Start Hand or Face only
   from a user action, retain adapter disconnect functions, and call
   \`motion.destroy()\` during destination teardown.

Read \`motion-control-module/README.md\` for the API, examples, setup details,
and troubleshooting. Use \`PROMPT_EXAMPLES.md\` when integrating through an AI
website builder.

## Included

- Original NT Motion Control source, built ESM, TypeScript declarations,
  source maps, adapters, examples, styles, asset-copy tooling, and
  documentation.
- Bundled Google MediaPipe Hand and Face Landmarker model files and
  version-matched MediaPipe 0.10.35 WASM assets.

## Licensing

- Original NT Motion Control code and documentation: MIT License.
- \`@mediapipe/tasks-vision\`, bundled MediaPipe WASM copies, and bundled
  Hand/Face Landmarker models: Apache License 2.0.

See \`motion-control-module/THIRD_PARTY_NOTICES.md\` for exact source URLs,
SHA-256 provenance, and license details.
`);

const packageFiles = (await walk(releaseRoot))
  .filter(async (path) => (await stat(path)).isFile());
const actualPackageFiles = [];
for (const path of packageFiles) {
  if ((await stat(path)).isFile()) actualPackageFiles.push(path);
}
actualPackageFiles.sort((a, b) => a.localeCompare(b));
const manifestLines = [];
for (const path of actualPackageFiles) {
  manifestLines.push(`${await sha256(path)}  ${relative(releaseRoot, path)}`);
}
await writeFile(
  join(releaseRoot, "MANIFEST.sha256"),
  `${manifestLines.join("\n")}\n`,
);

const releasePaths = [releaseRoot, ...await walk(releaseRoot)];
for (const path of releasePaths) {
  await utimes(path, normalizedTime, normalizedTime);
}

const zipEntries = (await walk(releaseRoot))
  .filter((path) => !path.endsWith("/"));
const zipFiles = [];
for (const path of zipEntries) {
  if ((await stat(path)).isFile()) {
    zipFiles.push(relative(outputRoot, path));
  }
}
zipFiles.sort((a, b) => a.localeCompare(b));
const zip = spawnSync("zip", ["-X", "-q", zipPath, "-@"], {
  cwd: outputRoot,
  encoding: "utf8",
  input: `${zipFiles.join("\n")}\n`,
});
if (zip.status !== 0) {
  throw new Error(`zip failed: ${zip.stderr || zip.stdout}`);
}

const zipHash = await sha256(zipPath);
await writeFile(checksumPath, `${zipHash}  ${zipName}\n`);

console.log(`Release directory: ${releaseRoot}`);
console.log(`ZIP: ${zipPath}`);
console.log(`SHA-256: ${zipHash}`);
console.log(`Checksum: ${checksumPath}`);
