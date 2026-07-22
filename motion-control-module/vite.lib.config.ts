import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const moduleRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  build: {
    outDir: resolve(moduleRoot, "dist"),
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve(moduleRoot, "src/index.ts"),
      formats: ["es"],
      fileName: "index",
    },
    rollupOptions: {
      external: ["@mediapipe/tasks-vision"],
    },
  },
});
