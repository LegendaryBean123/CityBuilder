// @vitest-environment jsdom
// Autosave is state-layer glue over the browser lifecycle, so it gets a light smoke
// test (R4: UI/glue tested lightly): the periodic timer fires, backgrounding saves,
// and the burst of unload events a tab-close produces doesn't thrash storage.

import { afterEach, describe, it, expect, vi } from 'vitest'
import { startAutosave, stopAutosave } from './autosave'
import { setGame } from './stores/gameStore'
import { createInitialState } from '../systems/sim/pipeline'
import { registry } from './runtime'
import type { StorageAdapter } from '../persistence/storage/adapter'

/** A memory adapter that counts writes to the main slot (backup writes don't count). */
function countingAdapter(): { adapter: StorageAdapter; mainWrites: () => number } {
  const store = new Map<string, string>()
  let mainWrites = 0
  const adapter: StorageAdapter = {
    read: (k) => Promise.resolve(store.get(k) ?? null),
    write: (k, v) => {
      if (k === 'save') mainWrites += 1
      store.set(k, v)
      return Promise.resolve()
    },
    remove: (k) => {
      store.delete(k)
      return Promise.resolve()
    },
  }
  return { adapter, mainWrites: () => mainWrites }
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
const hide = (): void => {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
}

afterEach(() => stopAutosave())

describe('autosave lifecycle (M5)', () => {
  it('writes on the periodic timer', async () => {
    vi.useFakeTimers()
    try {
      const { adapter, mainWrites } = countingAdapter()
      setGame(createInitialState(registry, 1))
      startAutosave(adapter)
      await vi.advanceTimersByTimeAsync(10_000)
      expect(mainWrites()).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('saves when the tab is backgrounded (visibilitychange → hidden)', async () => {
    const { adapter, mainWrites } = countingAdapter()
    setGame(createInitialState(registry, 2))
    startAutosave(adapter)

    hide()
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(mainWrites()).toBe(1)
  })

  it('deduplicates the burst of unload events over unchanged state', async () => {
    const { adapter, mainWrites } = countingAdapter()
    setGame(createInitialState(registry, 3))
    startAutosave(adapter)

    hide()
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('beforeunload'))
    await flush()
    expect(mainWrites()).toBe(1) // one write, not three
  })

  it('saves again once the state actually changes', async () => {
    const { adapter, mainWrites } = countingAdapter()
    setGame(createInitialState(registry, 4))
    startAutosave(adapter)

    window.dispatchEvent(new Event('pagehide'))
    await flush()
    expect(mainWrites()).toBe(1)

    setGame(createInitialState(registry, 5)) // a new state reference
    window.dispatchEvent(new Event('pagehide'))
    await flush()
    expect(mainWrites()).toBe(2)
  })
})
