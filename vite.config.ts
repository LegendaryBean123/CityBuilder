/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the production bundle works when served from a GitHub Pages
  // project subpath (https://<user>.github.io/<repo>/) without hardcoding the repo name.
  base: './',
  plugins: [react()],
  test: {
    // Default to Node: the sim/systems tests are headless and must stay fast (R4).
    // UI smoke tests opt into jsdom per-file with a `// @vitest-environment jsdom`
    // docblock, so DOM setup never taxes the deterministic sim suite.
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Registers jest-dom matchers and React unmount-between-tests cleanup.
    setupFiles: ['./src/test/setup.ts'],
    server: {
      deps: {
        // Cold-cache guard for the whole suite. `setup.ts` imports the testing-library
        // packages at top level and calls `afterEach`. On a cold `node_modules/.vite`
        // cache, Vite's dep-optimizer pre-bundles those deps and can hand the setup file a
        // *second* copy of Vitest's hook registry — so `afterEach` binds to a runner that
        // isn't the active one and throws "Vitest failed to find the current suite",
        // failing all 44 files on the first invocation (a warm retry then passes). Routing
        // them through Vite's module graph instead of the optimizer keeps a single Vitest
        // instance, so a one-shot cold CI run is deterministic.
        inline: [/@testing-library\//, /jest-dom/],
      },
    },
  },
})
