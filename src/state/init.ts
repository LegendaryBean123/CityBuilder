// Startup wiring: load the saved game (or start fresh), apply offline catch-up,
// then start the autosave and the real-time loop. Called once from the app shell
// on mount. Everything time/storage-facing (Date.now, IndexedDB) lives here in
// `state/`, never in the sim.

import { computeOffline } from '../persistence/offline'
import { loadGame } from '../persistence/save'
import type { StorageAdapter } from '../persistence/storage/adapter'
import {
  createIndexedDbAdapter,
  isIndexedDbAvailable,
} from '../persistence/storage/indexedDbAdapter'
import { createMemoryAdapter } from '../persistence/storage/memoryAdapter'
import { WOOD } from '../content'
import { startAutosave, stopAutosave } from './autosave'
import { startGameLoop, stopGameLoop } from './gameLoop'
import { PINNED_SEED, registry, tickSteps } from './runtime'
import { setGame } from './stores/gameStore'
import { useUiStore } from './stores/uiStore'

/** Pick the best available storage backend (IndexedDB in the browser, memory otherwise). */
export function defaultAdapter(): StorageAdapter {
  return isIndexedDbAvailable() ? createIndexedDbAdapter() : createMemoryAdapter()
}

/**
 * Initialize the running game. If a save exists, load it and replay the elapsed
 * offline time (capped); otherwise leave the store's fresh initial state in place
 * (so we never clobber play that happened before init resolved). Idempotent-ish:
 * `stop()` should be called on teardown.
 */
export async function initGame(adapter: StorageAdapter = defaultAdapter()): Promise<void> {
  const loaded = await loadGame(adapter, registry, PINNED_SEED)

  if (loaded) {
    const elapsedMs = Date.now() - loaded.savedAt
    const { state, summary } = computeOffline(loaded.state, elapsedMs, tickSteps)
    setGame(state)
    if (summary.ticks > 0 && (summary.gained[WOOD] ?? 0) > 0) {
      useUiStore.getState().showWelcomeBack(summary)
    }
  }
  // No save → keep the store's initial state (set at store creation).

  startAutosave(adapter)
  startGameLoop()
}

/** Tear down loop + autosave (used on app unmount and in tests). */
export function stopGame(): void {
  stopGameLoop()
  stopAutosave()
}
