// Construction / purchasing flow (§3.8): buying a building debits resources and
// credits the player's *inventory* — it does not place anything. Placement is a
// separate spatial decision (systems/placement), which is the GDD's deliberate
// "purchase ≠ placement" split (§3.6): the economic choice (can I afford it?) is
// kept apart from the spatial one (where does it go?). Kept a small flow, not a
// god-system, to avoid hidden coupling.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { canAfford, spend } from '../economy/economy'
import { meetsAll } from '../unlocks/unlocks'

export interface BuyResult {
  readonly city: CityState
  /** The purchased def id, or null if the purchase was rejected (unaffordable/unknown). */
  readonly defId: string | null
}

/**
 * Attempt to buy `defId`. Validates the def exists, that its data-driven unlock requirements are
 * met, and that it is affordable; on success debits the cost and adds one copy to inventory (to
 * be placed later). On failure returns the city unchanged and a null defId.
 *
 * The unlock check moved *into the sim* in M10 (it had been enforced only by the UI hiding the
 * buy button since M4). That gap was harmless while every gate was a soft milestone cadence, but
 * era gates are a progression contract: content revealed by reaching an era must be genuinely
 * unreachable before it, or the gate is decoration. Validating in the transaction also keeps the
 * intent API honest — a dispatched intent, a replayed log, and a UI click all obey the same
 * rules, which is exactly what §5.6 means by "intents are validated and applied by systems".
 */
export function buyBuilding(city: CityState, defId: string, registry: ContentRegistry): BuyResult {
  const def = registry.findBuilding(defId)
  if (!def) return { city, defId: null }
  if (!meetsAll(def.requires, city, registry)) return { city, defId: null }
  if (!canAfford(city, def.cost)) return { city, defId: null }

  const debited = spend(city, def.cost)
  const nextCity: CityState = {
    ...debited,
    inventory: { ...debited.inventory, [defId]: (debited.inventory[defId] ?? 0) + 1 },
  }
  return { city: nextCity, defId }
}
