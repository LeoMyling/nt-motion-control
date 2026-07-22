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
const customerPackage = {
  name: sourcePackage.name,
  version: sourcePackage.version,
  description: "Framework-neutral local hand and face motion controls for websites.",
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
  `${JSON.stringify(customerPackage, null, 2)}\n`,
);

await writeFile(join(releaseRoot, "README.md"), `# NT Motion Control v1.0 — Quick Start

This download contains the copy-ready Motion Control module. It keeps webcam
processing local to the browser and does not start a camera when imported.

## Install

1. Copy the complete \`motion-control-module/\` folder into your website or
   Emergent project.
2. From the destination project root, install the exact runtime dependency:

   \`\`\`bash
   npm install @mediapipe/tasks-vision@0.10.35
   \`\`\`

3. Copy the local models and WASM files into the site's public directory:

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

Source, built ESM, TypeScript declarations, source maps, Hand and Face models,
MediaPipe 0.10.35 WASM assets, adapters, examples, styles, asset-copy tooling,
documentation, MIT license, and third-party attribution.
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

console.log(`Customer directory: ${releaseRoot}`);
console.log(`ZIP: ${zipPath}`);
console.log(`SHA-256: ${zipHash}`);
console.log(`Checksum: ${checksumPath}`);
