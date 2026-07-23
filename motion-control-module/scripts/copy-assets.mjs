import { cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../assets/", import.meta.url));
const destination = resolve(
  process.cwd(),
  process.argv[2] ?? "public/motion-control",
);

await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true, force: true });

console.log(
  `Copied bundled Google MediaPipe Landmarker models and Tasks Vision WASM assets to ${destination}`,
);
