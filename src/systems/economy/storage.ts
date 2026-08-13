// Storage forecasting (M11) — "how long until this fills up or runs dry?".
//
// The Manage window's resource ledger predicts caps and shortages instead of letting the
// player discover them (GDD §18 QoL: *time-to-full/empty*). That prediction is a pure
// function of three numbers the game already computes — the current amount, the cap, and
// the **net** rate from `netProductionRates` — so nothing here re-derives a rate. It reads
// the same modifier-stack figure the HUD arrows and the sim itself use, which is what makes
// every predicted duration traceable to the buildings behind it (Pillar 5).
//
// Derived, never stored (§5.4): a forecast is recomputed from state, so it can never go
// stale. Pure over CityState — no React, no wall-clock, no randomness.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { netProductionRates } from './rates'
import { clamp } from '../../utils/math'

/**
 * Rates below this magnitude count as flat. A net rate is a float sum of many modifier
 * chains, so an economy that is *exactly* balanced lands on ±1e-15 rather than 0; without
 * a dead band the ledger would show a nonsense "~317h to empty" on a steady resource.
 */
export const RATE_EPSILON = 1e-6

/**
 * What a resource is doing right now. `full`/`empty` are the terminal states (the forecast
 * has already arrived); `filling`/`draining` carry a live estimate; `steady` means the flows
 * cancel out.
 */
export type FillState = 'full' | 'filling' | 'draining' | 'empty' | 'steady'

/** One resource's storage picture: where it stands, where it's heading, and how soon. */
export interface StorageForecast {
  readonly resourceId: string
  readonly amount: number
  readonly cap: number
  /** Production − consumption per second, through the modifier stack (may be negative). */
  readonly netRate: number
  /** amount ÷ cap, clamped to [0, 1]. 0 when the resource has no cap. */
  readonly fillFraction: number
  readonly state: FillState
  /** Seconds until the cap is reached, or null unless `state === 'filling'`. */
  readonly secondsToFull: number | null
  /** Seconds until the stock is exhausted, or null unless `state === 'draining'`. */
  readonly secondsToEmpty: number | null
}

/**
 * Forecast one resource from its raw numbers. Split out from `cityLedger` so the edge cases
 * — a flat rate, an already-full store, an already-empty one — are directly testable without
 * building a city.
 *
 * The rules (M11 Q6): a flat net rate predicts nothing; filling toward a cap predicts
 * time-to-full; draining predicts time-to-empty; reaching either end is reported as the
 * terminal state with no estimate, because there is nothing left to wait for.
 */
export function forecastStorage(
  resourceId: string,
  amount: number,
  cap: number,
  netRate: number,
): StorageForecast {
  const fillFraction = cap > 0 ? clamp(amount / cap, 0, 1) : 0
  const atCap = cap > 0 && amount >= cap
  const atZero = amount <= 0

  let state: FillState
  let secondsToFull: number | null = null
  let secondsToEmpty: number | null = null

  if (netRate > RATE_EPSILON) {
    // Filling. Overflow above a cap is wasted (the GDD's storage brake), so "full" is a
    // state worth surfacing rather than a rounding detail.
    state = atCap ? 'full' : 'filling'
    if (!atCap) secondsToFull = (cap - amount) / netRate
  } else if (netRate < -RATE_EPSILON) {
    state = atZero ? 'empty' : 'draining'
    if (!atZero) secondsToEmpty = amount / -netRate
  } else {
    state = atCap ? 'full' : atZero ? 'empty' : 'steady'
  }

  return { resourceId, amount, cap, netRate, fillFraction, state, secondsToFull, secondsToEmpty }
}

/**
 * The whole ledger: one forecast per resource in the registry, in content order. Data-driven
 * (D6) — a new resource appears here with no code change. The net rates come from one
 * `netProductionRates` call, which is memoised on `(map, entities, research, era)` identity, so
 * building the full ledger on every store update costs one record lookup per resource.
 */
export function cityLedger(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): readonly StorageForecast[] {
  const net = netProductionRates(city, registry, spatial)
  return registry.allResources().map((def) => {
    const held = city.resources[def.id]
    return forecastStorage(def.id, held?.amount ?? 0, held?.cap ?? 0, net[def.id] ?? 0)
  })
}
