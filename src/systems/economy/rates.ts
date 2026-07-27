// Net resource-flow rates (derived, §5.4) — the single home for "production minus
// consumption", so no caller hand-rolls a per-resource `if (id === FOOD)` branch.
// Before this module the food sink was re-derived in three places (the HUD rate
// selector, the resource-breakdown legibility panel, and the advisor); each hardcoded
// `resourceId === FOOD ? … − foodConsumptionRate` and none would have generalised to a
// second consumable. `consumptionRates` centralises that: it returns consumption keyed
// by resource, and callers just do `production[id] − (consumption[id] ?? 0)`.
//
// This is the seam M7's production chains extend, not replace: a factory that *consumes*
// planks to make a refined good adds its input draw into `consumptionRates` (alongside
// the citizen food drain) and every net-rate reader — HUD, breakdown, advisor — reflects
// it with zero further edits. Read-only composition of public system reads (like the
// advisor), never a mutator; pure over CityState (no React, time, or randomness).

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { FOOD } from '../../content/resources'
import { inputRates, productionRates } from '../production/production'
import { foodConsumptionRate } from '../citizens/population'

/**
 * Total per-second consumption for each resource, keyed by resource id: the citizen food
 * drain (idle included) *plus* every refined producer's recipe draw (M7 — a Sawmill draws
 * Wood, a Workshop draws Planks + Stone). Summed here so every net-rate reader — HUD arrows,
 * the resource breakdown, the advisor — reflects both sinks with zero further edits. A
 * resource with no consumption is simply absent from the record (read with `?? 0`).
 */
export function consumptionRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const rates: Record<string, number> = { ...inputRates(city, registry, spatial) }
  const food = foodConsumptionRate(city)
  if (food > 0) rates[FOOD] = (rates[FOOD] ?? 0) + food
  return rates
}

/**
 * Net per-second flow (production − consumption) for each resource, through the same
 * modifier stack production uses — so the HUD's rate arrows can never drift from what the
 * sim applies. A negative value is a deficit the player must fix (e.g. Food underwater).
 */
export function netProductionRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const net: Record<string, number> = { ...productionRates(city, registry, spatial) }
  for (const [resourceId, amount] of Object.entries(consumptionRates(city, registry, spatial))) {
    net[resourceId] = (net[resourceId] ?? 0) - amount
  }
  return net
}
