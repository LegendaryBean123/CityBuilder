// Economy system (§3.3): owns resource balances and the rules that change them —
// applying deltas, enforcing storage caps (overflow wasted), and answering
// affordability. Pure functions over CityState: given state + inputs → next
// state. No React, no wall-clock, no randomness.
//
// Immutability with structural sharing (D2): every helper returns the *same*
// CityState reference when nothing changed, and only clones the branches that
// did. This is what lets granular selectors skip re-rendering unchanged rows.

import type { CityState, ResourceState } from '../../types/state'
import { clamp } from '../../utils/math'

/** True if the city can pay `cost` (every resource present in sufficient amount). */
export function canAfford(city: CityState, cost: Readonly<Record<string, number>>): boolean {
  for (const [id, amount] of Object.entries(cost)) {
    const row = city.resources[id]
    if (!row || row.amount < amount) return false
  }
  return true
}

/**
 * Add `delta` to a resource, clamped to [0, cap]. Overflow above the cap is
 * discarded (the GDD storage brake). Returns the same city if the amount is
 * unchanged (e.g. a full stockpile receiving more) — structural sharing.
 */
export function addResource(city: CityState, id: string, delta: number): CityState {
  const row = city.resources[id]
  if (!row) return city // unknown resource: no-op (validated content prevents this in practice)
  const nextAmount = clamp(row.amount + delta, 0, row.cap)
  if (nextAmount === row.amount) return city

  const nextRow: ResourceState = { amount: nextAmount, cap: row.cap }
  return {
    ...city,
    resources: { ...city.resources, [id]: nextRow },
  }
}

/**
 * Debit a multi-resource cost. Caller must have checked `canAfford`; spending
 * more than held is clamped at 0 (defensive). Returns a new city with only the
 * touched resource rows cloned.
 */
export function spend(city: CityState, cost: Readonly<Record<string, number>>): CityState {
  let next = city
  for (const [id, amount] of Object.entries(cost)) {
    next = addResource(next, id, -amount)
  }
  return next
}
