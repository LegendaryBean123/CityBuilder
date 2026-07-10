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
  },
})
