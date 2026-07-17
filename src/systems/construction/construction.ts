// Construction / purchasing flow (§3.8): buying a building debits resources and
// credits the player's *inventory* — it does not place anything. Placement is a
// separate spatial decision (systems/placement), which is the GDD's deliberate
// "purchase ≠ placement" split (§3.6): the economic choice (can I afford it?) is
// kept apart from the spatial one (where does it go?). Kept a small flow, not a
// god-system, to avoid hidden coupling.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { canAfford, spend } from '../economy/economy'

export interface BuyResult {
  readonly city: CityState
  /** The purchased def id, or null if the purchase was rejected (unaffordable/unknown). */
  readonly defId: string | null
}

/**
 * Attempt to buy `defId`. Validates the def exists and is affordable; on success
 * debits the cost and adds one copy to inventory (to be placed later). On failure
 * returns the city unchanged and a null defId.
 */
export function buyBuilding(city: CityState, defId: string, registry: ContentRegistry): BuyResult {
  const def = registry.findBuilding(defId)
  if (!def) return { city, defId: null }
  if (!canAfford(city, def.cost)) return { city, defId: null }

  const debited = spend(city, def.cost)
  const nextCity: CityState = {
    ...debited,
    inventory: { ...debited.inventory, [defId]: (debited.inventory[defId] ?? 0) + 1 },
  }
  return { city: nextCity, defId }
}
