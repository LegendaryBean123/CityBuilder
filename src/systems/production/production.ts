// Production system (§3.4): each producer converts its inputs to outputs at a
// rate shaped by the modifier stack. In M1 the only producer is the Lumber Camp,
// which has no inputs and runs at its base rate (staffing + forest adjacency
// modifiers arrive in M2). Every rate still flows through `applyModifiers` — the
// seam is used now so features slot in as new modifier *sources*, not formula
// edits (D4).
//
// Returns the next city plus the resource-produced events, so the caller (the
// tick pipeline) can emit them for subscribers. Pure over CityState.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { ResourceProducedEvent } from '../../types/events'
import { applyModifiers, type Modifier } from '../../engine/modifiers/modifierStack'
import { addResource } from '../economy/economy'

export interface ProductionResult {
  readonly city: CityState
  readonly events: readonly ResourceProducedEvent[]
}

/**
 * Advance production by `dt` seconds: for every producer entity, compute each
 * output's effective amount through the modifier stack and apply it to the
 * ledger (respecting caps). M1 has no adjacency/tech, so the modifier set is
 * empty and effective rate === base rate — but the code path is the real one.
 */
export function resolveProduction(
  city: CityState,
  dt: number,
  registry: ContentRegistry,
): ProductionResult {
  let next = city
  const events: ResourceProducedEvent[] = []

  for (const entity of city.entities) {
    const def = registry.findBuilding(entity.defId)
    if (!def) continue

    for (const component of def.components) {
      if (component.kind !== 'producer') continue

      for (const output of component.outputs) {
        // No modifier sources in M1; the stack still governs the number (D4).
        const modifiers: readonly Modifier[] = []
        const effectiveRate = applyModifiers(output.ratePerSec, modifiers)
        const amount = effectiveRate * dt
        if (amount === 0) continue

        next = addResource(next, output.resourceId, amount)
        events.push({ type: 'resourceProduced', resourceId: output.resourceId, amount })
      }
    }
  }

  return { city: next, events }
}

/**
 * Derived, not stored (§5.4): the current net production rate per second for each
 * resource, computed through the same modifier stack production uses. Powers the
 * HUD's rate arrows and the "why is this number" breakdown later. Recomputing
 * guarantees the displayed rate can never drift from what production applies.
 */
export function productionRates(
  city: CityState,
  registry: ContentRegistry,
): Readonly<Record<string, number>> {
  const rates: Record<string, number> = {}
  for (const entity of city.entities) {
    const def = registry.findBuilding(entity.defId)
    if (!def) continue
    for (const component of def.components) {
      if (component.kind !== 'producer') continue
      for (const output of component.outputs) {
        const rate = applyModifiers(output.ratePerSec, [])
        rates[output.resourceId] = (rates[output.resourceId] ?? 0) + rate
      }
    }
  }
  return rates
}
