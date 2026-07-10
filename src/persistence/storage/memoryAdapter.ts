// In-memory storage adapter — for tests and SSR/no-storage fallback. Same
// contract as the IndexedDB adapter, so persistence logic is exercised in tests
// without a browser.

import type { StorageAdapter } from './adapter'

export function createMemoryAdapter(seed?: Record<string, string>): StorageAdapter {
  const store = new Map<string, string>(seed ? Object.entries(seed) : [])
  return {
    async read(key) {
      return store.has(key) ? (store.get(key) as string) : null
    },
    async write(key, value) {
      store.set(key, value)
    },
    async remove(key) {
      store.delete(key)
    },
  }
}
