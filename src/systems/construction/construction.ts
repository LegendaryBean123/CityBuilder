// Construction / purchasing flow (§3.8): buying a building debits resources and
// creates the entity. In M1 the building is *auto-placed* — there is no grid and
// no inventory yet (both arrive in M2, when this flow will instead credit
// inventory and placement will consume it). Kept as a small flow, not a
// god-system, to avoid hidden coupling.

import type { CityState, EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { canAfford, spend } from '../economy/economy'

export interface BuyResult {
  readonly city: CityState
  /** The created entity, or null if the purchase was rejected (unaffordable). */
  readonly entity: EntityState | null
}

/**
 * Attempt to buy `defId`. Validates the def exists and is affordable; on success
 * debits the cost and appends a new entity with a deterministic counter-based ID
 * (never Math.random/uuid — determinism, D2). On failure returns the city
 * unchanged and a null entity.
 */
export function buyBuilding(
  city: CityState,
  defId: string,
  registry: ContentRegistry,
): BuyResult {
  const def = registry.findBuilding(defId)
  if (!def) return { city, entity: null }
  if (!canAfford(city, def.cost)) return { city, entity: null }

  const entity: EntityState = { id: `e${city.nextEntityId}`, defId }
  const debited = spend(city, def.cost)
  const nextCity: CityState = {
    ...debited,
    entities: [...debited.entities, entity],
    nextEntityId: debited.nextEntityId + 1,
  }
  return { city: nextCity, entity }
}
