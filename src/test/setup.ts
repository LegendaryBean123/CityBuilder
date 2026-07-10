// Vitest setup shared by all test files (referenced from vite.config.ts `setupFiles`).
//
// Two jobs, both cheap and safe in the default `node` environment:
//   1. Register @testing-library/jest-dom matchers (toBeInTheDocument, etc.) on `expect`.
//      This also augments Vitest's `expect` types, so UI smoke tests typecheck.
//   2. Unmount React trees between tests so jsdom-based tests don't leak into each other.
//      cleanup() is a no-op when nothing was rendered, so node-only sim tests pay nothing.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
