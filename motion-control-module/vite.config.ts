import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const moduleRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: resolve(moduleRoot, "demo"),
  base: "./",
  publicDir: resolve(moduleRoot, "assets"),
  build: {
    outDir: resolve(moduleRoot, "demo-dist"),
    emptyOutDir: true,
  },
});
