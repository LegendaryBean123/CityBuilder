// Offline progress (§7.4, §3.15): on load, replay the *same* deterministic tick
// forward for the elapsed time, capped. There is no separate offline formula —
// this is the architectural payoff of the headless deterministic core: "offline"
// is just "run N more ticks with no intents."
//
// M5 enriches the return summary (real time-away + buildings that crossed an unlock
// gate while away) so the welcome-back line reads as a reward, not just a delta. The
// *commit* that makes a replay one-shot (never replayed twice across two loads) lives
// one layer up in `persistence/session.ts`, where storage is written.

import type { GameState, ResourceLedger } from '../types/state'
import type { ContentRegistry } from '../engine/registry/registry'
import type { TickStep } from '../engine/simulate'
import { runTick } from '../systems/sim/pipeline'
import { unlockedBuildings } from '../systems/unlocks/unlocks'
import { clamp } from '../utils/math'

// [tuning] P4: ~4-hour catch-up cap at full rate → ≤ 14,400 ticks, replays instantly.
export const OFFLINE_CAP_SECONDS = 4 * 60 * 60
const TICK_MS = 1000

export interface OfflineSummary {
  /**
   * Real wall-clock seconds the player was away (uncapped, floored). Distinct from
   * `ticks`: a 6h absence reports `awaySeconds ≈ 21600` but only replays the capped
   * `ticks` — the UI can then say "away 6h (progress capped at 4h)".
   */
  readonly awaySeconds: number
  /** Whole ticks replayed (after the cap). */
  readonly ticks: number
  /** Whether the elapsed time hit the cap (some time was forfeited). */
  readonly capped: boolean
  /** Net change per resource during catch-up (can be negative, e.g. Food drained). */
  readonly gained: Readonly<Record<string, number>>
  /** Net population change during catch-up (births − deaths). */
  readonly populationDelta: number
  /**
   * Building defIds that crossed their data-driven unlock gate *during* the replay
   * (e.g. Market once population passed 8 while away) — the "notable milestones"
   * of the welcome-back summary. Derived by diffing the unlocked catalog before vs
   * after, so it reuses the M4 unlock evaluator rather than tracking events.
   */
  readonly unlockedDefIds: readonly string[]
}

/** Per-resource delta between two ledgers, keyed by resource id. */
function ledgerDelta(before: ResourceLedger, after: ResourceLedger): Record<string, number> {
  const delta: Record<string, number> = {}
  for (const id of Object.keys(after)) {
    const change = (after[id]?.amount ?? 0) - (before[id]?.amount ?? 0)
    if (change !== 0) delta[id] = change
  }
  return delta
}

export interface OfflineResult {
  readonly state: GameState
  readonly summary: OfflineSummary
}

/** DefIds unlocked in `after` but not in `before` — buildings that crossed a gate while away. */
function newlyUnlocked(
  before: GameState,
  after: GameState,
  registry: ContentRegistry,
): string[] {
  const wasUnlocked = new Set(unlockedBuildings(before.world.city, registry).map((d) => d.id))
  return unlockedBuildings(after.world.city, registry)
    .filter((d) => !wasUnlocked.has(d.id))
    .map((d) => d.id)
}

/**
 * Replay `elapsedMs` of real time (converted to whole 1s ticks, capped) onto
 * `state`, with no player intents. Returns the caught-up state and a summary for
 * the "welcome back" UI. The `registry` is read-only — used only to derive which
 * buildings became unlockable during the replay, not to change the sim.
 */
export function computeOffline(
  state: GameState,
  elapsedMs: number,
  steps: readonly TickStep<GameState>[],
  registry: ContentRegistry,
): OfflineResult {
  const wholeTicks = Math.floor(Math.max(0, elapsedMs) / TICK_MS)
  const ticks = clamp(wholeTicks, 0, OFFLINE_CAP_SECONDS)
  const capped = wholeTicks > OFFLINE_CAP_SECONDS

  const before = state.world.city

  let next = state
  for (let i = 0; i < ticks; i++) {
    next = runTick(next, [], 1, steps).state
  }

  const after = next.world.city

  return {
    state: next,
    summary: {
      awaySeconds: wholeTicks,
      ticks,
      capped,
      gained: ledgerDelta(before.resources, after.resources),
      populationDelta: after.population - before.population,
      unlockedDefIds: newlyUnlocked(state, next, registry),
    },
  }
}
