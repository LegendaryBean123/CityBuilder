// Selectors (§5.5): the read contract. Components subscribe through these narrow,
// primitive-returning functions so a component re-renders only when *its* number
// changes (structural sharing, D2, keeps unchanged branches identity-stable).
// Derived values (rates, affordability, counts) are computed here, never stored.

import { canAfford } from '../systems/economy/economy'
import { productionRates } from '../systems/production/production'
import { registry, spatial } from './runtime'
import type { GameStoreState } from './stores/gameStore'

/** Current amount of a resource (primitive → cheap subscription). */
export const selectResourceAmount =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.resources[resourceId]?.amount ?? 0

/** Storage cap of a resource. */
export const selectResourceCap =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.resources[resourceId]?.cap ?? 0

/** Net production rate per second for a resource (derived through the modifier stack). */
export const selectResourceRate =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    productionRates(s.game.world.city, registry, spatial)[resourceId] ?? 0

/** How many of a given building the player owns. */
export const selectBuildingCount =
  (defId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.entities.reduce((n, e) => (e.defId === defId ? n + 1 : n), 0)

/** Whether the player can currently afford a building. */
export const selectCanAffordBuilding =
  (defId: string) =>
  (s: GameStoreState): boolean => {
    const def = registry.findBuilding(defId)
    return def ? canAfford(s.game.world.city, def.cost) : false
  }
