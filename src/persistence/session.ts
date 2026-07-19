// Load-and-replay orchestration (§8.6, absence safety): the single place that turns
// a stored save + the wall-clock "now" into a caught-up, ready-to-play state. It
// loads (recovering from backup if the main slot is corrupt), replays the capped
// offline span (persistence/offline), and then *commits* the result to storage
// stamped at `now`.
//
// That commit is the absence-safety keystone: it overwrites the stale `savedAt`, so
// the same span is never replayed twice across two loads — no duplicate-replay, and
// no "close-and-reopen to farm offline gains" exploit — even if the tab closes
// before the next autosave fires. `now` is passed in (never read from a clock here),
// so the sim's no-wall-clock rule holds and the whole flow stays deterministically
// testable end-to-end.

import type { ContentRegistry } from '../engine/registry/registry'
import type { TickStep } from '../engine/simulate'
import type { GameState } from '../types/state'
import { computeOffline, type OfflineSummary } from './offline'
import { loadGame, saveGame } from './save'
import type { StorageAdapter } from './storage/adapter'

export interface SessionLoad {
  readonly state: GameState
  readonly summary: OfflineSummary
}

/**
 * Load the saved game and fast-forward it by the real time elapsed since it was
 * saved (converted to whole 1s ticks, capped at the 4h offline buffer), then persist
 * the caught-up state stamped at `now` so the replay is committed and never repeated.
 * Returns null when there is no loadable save in either slot — the caller keeps its
 * fresh initial state rather than clobbering play that started before load resolved.
 */
export async function loadAndReplay(
  adapter: StorageAdapter,
  registry: ContentRegistry,
  fallbackSeed: number,
  steps: readonly TickStep<GameState>[],
  now: number,
): Promise<SessionLoad | null> {
  const loaded = await loadGame(adapter, registry, fallbackSeed)
  if (!loaded) return null

  const elapsedMs = now - loaded.savedAt
  const { state, summary } = computeOffline(loaded.state, elapsedMs, steps, registry)

  // Commit the caught-up state at `now`. A subsequent load then computes ~0 elapsed
  // and replays nothing — the span is consumed exactly once (absence safety).
  await saveGame(adapter, state, now)

  return { state, summary }
}
