// Production system (§3.4): each producer converts inputs to outputs at a rate
// shaped by the modifier stack. In M2 the Lumber Camp gains its first real
// modifier source — forest adjacency (systems/placement/adjacency) — so *where*
// it sits changes what it makes. The base rate still flows through
// `applyModifiers` exactly as in M1; adjacency arrives as new modifier *sources*,
// not as a formula edit. That is the whole point of the D4 stack.
//
// Returns the next city plus the resource-produced events, so the caller (the
// tick pipeline) can emit them for subscribers. Pure over CityState.

import type { CityState, EntityState, MapState } from '../../types/state'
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

  // Non-producers (House, Market) never yield output — skip the modifier work entirely
  // rather than compute adjacency/aura/staffing sources whose result is thrown away.
  let hasProducer = false
  for (const component of def.components) if (component.kind === 'producer') hasProducer = true
  if (!hasProducer) return []

  // The live modifier sources, each a distinct `type` so the stack sums within a
  // type and multiplies across (D4): terrain adjacency (D11), the Market radius aura
  // (D14 — the second spatial rule), and staffing (P1). Where it sits, what covers
  // it, *and* how staffed it is all shape output — composed, never special-cased.
  const modifiers = [
    ...adjacencyModifiers(entity, city, registry, spatial),
    ...marketModifiers(entity, city, registry),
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

// Read-side memo for `productionRates` (the D10 identity-memo pattern, mirroring the
// spatial index cache). Gross rates are a pure function of `(map, entities)` — production
// reads terrain adjacency, aura coverage, and each entity's `workers`, but never
// `resources` or `population` — so they change only on a placement/staffing/expansion op,
// never on an ordinary production tick. Yet the HUD rate arrows, the advisor's food-net,
// and the resource breakdown all read this on *every* store update (every tick); without
// the memo each call re-ran `entityProduction` over every entity × every modifier source
// (the M4 "per-tick full recompute" debt). Keyed on the entities array with a nested
// map-identity check — a cache hit equals a recompute (no hidden state that can desync the
// sim), and concurrent boards (offline replay, tests) stay isolated via the WeakMap.
interface RatesCacheEntry {
  readonly map: MapState
  readonly rates: Readonly<Record<string, number>>
}
const ratesCache = new WeakMap<ReadonlyArray<EntityState>, RatesCacheEntry>()

/**
 * Derived, not stored (§5.4): the current gross production rate per second for each
 * resource, computed through the same modifier stack production uses (so the HUD's
 * rate arrows can never drift from what production applies). Memoised on `(map, entities)`
 * identity, so on a normal tick (resources change, placement doesn't) it is O(1). The
 * returned record is shared — callers must treat it as read-only (spread before mutating).
 */
export function productionRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const cached = ratesCache.get(city.entities)
  if (cached && cached.map === city.map) return cached.rates

  const rates: Record<string, number> = {}
  for (const entity of city.entities) {
    for (const { resourceId, effective } of entityProduction(entity, city, registry, spatial)) {
      rates[resourceId] = (rates[resourceId] ?? 0) + effective
    }
  }
  ratesCache.set(city.entities, { map: city.map, rates })
  return rates
}
