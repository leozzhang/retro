/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the built dist/ also loads from disk in the desktop app.
  base: './',
  // Several tests run whole seasons or many live snaps; under the full parallel run they sit near vitest's 5 s default.
  // `WORLD=path` runs the tests and reports in a world file (src/world/testWorld.ts, docs/WORLDFILE.md).
  test: { testTimeout: 20_000, setupFiles: ['src/world/testWorld.ts'] },
});
