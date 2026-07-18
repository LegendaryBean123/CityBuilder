// Production system (§3.4): each producer converts inputs to outputs at a rate
// shaped by the modifier stack. In M2 the Lumber Camp gains its first real
// modifier source — forest adjacency (systems/placement/adjacency) — so *where*
// it sits changes what it makes. The base rate still flows through
// `applyModifiers` exactly as in M1; adjacency arrives as new modifier *sources*,
// not as a formula edit. That is the whole point of the D4 stack.
//
// Returns the next city plus the resource-produced events, so the caller (the
// tick pipeline) can emit them for subscribers. Pure over CityState.

import type { CityState, EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import type { ResourceProducedEvent } from '../../types/events'
import { applyModifiers, type Modifier } from '../../engine/modifiers/modifierStack'
import { adjacencyModifiers } from '../placement/adjacency'
import { marketModifiers } from '../placement/market'
import { staffingModifiers } from '../citizens/staffing'
import { addResource } from '../economy/economy'

export interface ProductionResult {
  readonly city: CityState
  readonly events: readonly ResourceProducedEvent[]
}

/** One output's base and effective (post-modifier) per-second rate, with its causes. */
export interface OutputBreakdown {
  readonly resourceId: string
  readonly base: number
  readonly effective: number
  readonly modifiers: readonly Modifier[]
}

/**
 * The per-second production breakdown for one placed entity: for each producer
 * output, its base rate, the modifiers acting on it (adjacency in M2), and the
 * effective rate through the stack. The single source for both what production
 * applies and the "why is this number" panel — they can never drift.
 */
export function entityProduction(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): OutputBreakdown[] {
  const def = registry.findBuilding(entity.defId)
  if (!def) return []

  // The live modifier sources, each a distinct `type` so the stack sums within a
  // type and multiplies across (D4): terrain adjacency (D11), the Market radius aura
  // (D14 — the second spatial rule), and staffing (P1). Where it sits, what covers
  // it, *and* how staffed it is all shape output — composed, never special-cased.
  const modifiers = [
    ...adjacencyModifiers(entity, city, registry, spatial),
    ...marketModifiers(entity, city, registry, spatial),
    ...staffingModifiers(entity, registry),
  ]
  const out: OutputBreakdown[] = []
  for (const component of def.components) {
    if (component.kind !== 'producer') continue
    for (const output of component.outputs) {
      out.push({
        resourceId: output.resourceId,
        base: output.ratePerSec,
        effective: applyModifiers(output.ratePerSec, modifiers),
        modifiers,
      })
    }
  }
  return out
}

/**
 * Advance production by `dt` seconds: for every producer entity, compute each
 * output's effective rate through the modifier stack (base + forest adjacency in
 * M2) and apply the amount to the ledger, respecting caps.
 */
export function resolveProduction(
  city: CityState,
  dt: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): ProductionResult {
  let next = city
  const events: ResourceProducedEvent[] = []

  for (const entity of city.entities) {
    for (const { resourceId, effective } of entityProduction(entity, city, registry, spatial)) {
      const amount = effective * dt
      if (amount === 0) continue
      next = addResource(next, resourceId, amount)
      events.push({ type: 'resourceProduced', resourceId, amount })
    }
  }

  return { city: next, events }
}

/**
 * Derived, not stored (§5.4): the current net production rate per second for each
 * resource, computed through the same modifier stack production uses (so the HUD's
 * rate arrows can never drift from what production applies). Recomputes adjacency
 * from live placement.
 */
export function productionRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const rates: Record<string, number> = {}
  for (const entity of city.entities) {
    for (const { resourceId, effective } of entityProduction(entity, city, registry, spatial)) {
      rates[resourceId] = (rates[resourceId] ?? 0) + effective
    }
  }
  return rates
}
