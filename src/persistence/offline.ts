// Offline progress (§7.4, §3.15): on load, replay the *same* deterministic tick
// forward for the elapsed time, capped. There is no separate offline formula —
// this is the architectural payoff of the headless deterministic core: "offline"
// is just "run N more ticks with no intents." (M1 is the stub form: no threats or
// events to resolve — that hardening is M5. The replay itself is real.)

import type { GameState, ResourceLedger } from '../types/state'
import type { TickStep } from '../engine/simulate'
import { runTick } from '../systems/sim/pipeline'
import { clamp } from '../utils/math'

// [tuning] P4: ~4-hour catch-up cap at full rate → ≤ 14,400 ticks, replays instantly.
export const OFFLINE_CAP_SECONDS = 4 * 60 * 60
const TICK_MS = 1000

export interface OfflineSummary {
  /** Whole ticks replayed (after the cap). */
  readonly ticks: number
  /** Whether the elapsed time hit the cap (some time was forfeited). */
  readonly capped: boolean
  /** Net change per resource during catch-up (can be negative, e.g. Food drained). */
  readonly gained: Readonly<Record<string, number>>
  /** Net population change during catch-up (births − deaths). */
  readonly populationDelta: number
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

/**
 * Replay `elapsedMs` of real time (converted to whole 1s ticks, capped) onto
 * `state`, with no player intents. Returns the caught-up state and a summary for
 * the "welcome back" UI.
 */
export function computeOffline(
  state: GameState,
  elapsedMs: number,
  steps: readonly TickStep<GameState>[],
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
      ticks,
      capped,
      gained: ledgerDelta(before.resources, after.resources),
      populationDelta: after.population - before.population,
    },
  }
}
