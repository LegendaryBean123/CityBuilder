// Startup wiring: load the saved game (or start fresh), apply offline catch-up,
// then start the autosave and the real-time loop. Called once from the app shell
// on mount. Everything time/storage-facing (Date.now, IndexedDB) lives here in
// `state/`, never in the sim.

import { clearSave } from '../persistence/save'
import { loadAndReplay } from '../persistence/session'
import type { StorageAdapter } from '../persistence/storage/adapter'
import {
  createIndexedDbAdapter,
  isIndexedDbAvailable,
} from '../persistence/storage/indexedDbAdapter'
import { createMemoryAdapter } from '../persistence/storage/memoryAdapter'
import { createInitialState } from '../systems/sim/pipeline'
import { startAutosave, stopAutosave } from './autosave'
import { startGameLoop, stopGameLoop } from './gameLoop'
import { resetSessionMetrics, startSessionMetrics, stopSessionMetrics } from './sessionMetrics'
import { resetStatistics, startStatistics, stopStatistics } from './statistics'
import { startEraNotifications, stopEraNotifications } from './eraNotifications'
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
  // Load + replay the offline span + commit the caught-up state (so the span is
  // consumed exactly once — see loadAndReplay). Date.now() is read here, in state/,
  // never in the sim.
  const loaded = await loadAndReplay(adapter, registry, PINNED_SEED, tickSteps, Date.now())

  if (loaded) {
    setGame(loaded.state)
    if (loaded.summary.ticks > 0) {
      useUiStore.getState().showWelcomeBack(loaded.summary)
    }
  }
  // No save → keep the store's initial state (set at store creation).

  startAutosave(adapter)
  startSessionMetrics()
  startStatistics()
  startEraNotifications()
  startGameLoop()
}

/** Tear down loop + autosave + metrics (used on app unmount and in tests). */
export function stopGame(): void {
  stopGameLoop()
  stopAutosave()
  stopSessionMetrics()
  stopStatistics()
  stopEraNotifications()
}

/**
 * A fresh world seed for a player-initiated restart — wall-clock-derived so each
 * restart rolls a *new* map instead of the same one. Wall-clock reads belong here in
 * `state/`, never in the sim; the sim only ever receives an already-chosen seed. The
 * generator's mix32 avalanches adjacent seeds, so even restarts a millisecond apart
 * produce entirely different terrain.
 */
function freshSeed(): number {
  return Date.now() >>> 0
}

/**
 * Player-initiated restart: wipe the game back to a fresh first-launch state. We
 * stop the loop + autosave *first* so nothing re-persists the old state mid-reset,
 * delete the save on disk, then drop a brand-new initial state into both stores and
 * bring the loop back up. Rolls a *new* seed each press (so the restarted city gets a
 * different map — unlike a clean install, which uses the pinned playtest seed); pass an
 * explicit `seed` to make a restart reproducible (tests, "replay this map"). (Whole-
 * GameState replacement lives here in `state/`, not in an intent — intents are
 * deterministic sim writes over the city, not storage-touching lifecycle events.)
 */
export async function resetGame(
  adapter: StorageAdapter = defaultAdapter(),
  seed: number = freshSeed(),
): Promise<void> {
  stopGame()
  await clearSave(adapter)
  setGame(createInitialState(registry, seed))
  useUiStore.getState().reset()
  resetSessionMetrics()
  resetStatistics()
  startAutosave(adapter)
  startSessionMetrics()
  startStatistics()
  startEraNotifications()
  startGameLoop()
}
