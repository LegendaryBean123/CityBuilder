// Selectors (§5.5): the read contract. Components subscribe through these narrow,
// primitive-returning functions so a component re-renders only when *its* number
// changes (structural sharing, D2, keeps unchanged branches identity-stable).
// Derived values (rates, affordability, counts) are computed here, never stored.

import { canAfford } from '../systems/economy/economy'
import {
  entityProduction,
  productionRates,
  type OutputBreakdown,
} from '../systems/production/production'
import { canPlace, canMove, type Placeability } from '../systems/placement'
import { workforceCapacity } from '../systems/citizens/citizens'
import { registry, spatial } from './runtime'
import type { CityState, EntityState, Inventory, MapState } from '../types/state'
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

// ── Board reads (M2) ─────────────────────────────────────────────────────────
// These return branch references that are identity-stable across production ticks
// (structural sharing, D2) and change only on a placement op — so a board/tray/
// panel subscribed to them re-renders on place/move/remove, never every tick.

/** The board's terrain (stable ref; regenerated only at city creation). */
export const selectMap = (s: GameStoreState): MapState => s.game.world.city.map

/** All placed entities (stable ref; new array on any placement op). */
export const selectEntities = (s: GameStoreState): ReadonlyArray<EntityState> =>
  s.game.world.city.entities

/** Unplaced buildings by def id (stable ref; new object on buy/place/remove). */
export const selectInventory = (s: GameStoreState): Inventory => s.game.world.city.inventory

/** How deep the spatial-undo stack is (0 → nothing to undo). */
export const selectUndoDepth = (s: GameStoreState): number => s.game.world.city.undo.length

/** A placed entity by id, or undefined. */
export const selectEntityById =
  (entityId: string | null) =>
  (s: GameStoreState): EntityState | undefined =>
    entityId ? s.game.world.city.entities.find((e) => e.id === entityId) : undefined

// ── Derived board info (helpers, not store selectors) ────────────────────────
// Pure over a CityState; they pull registry + the cached spatial service so the UI
// and the sim compute placement/production the same way (one source of truth).

export interface EntityInfo {
  readonly entity: EntityState
  readonly name: string
  readonly terrain: string | undefined
  readonly production: readonly OutputBreakdown[]
}

/** Everything the selection panel shows for one placed entity (§9.3 select→inspect). */
export function entityInfo(city: CityState, entityId: string): EntityInfo | null {
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return null
  const def = registry.findBuilding(entity.defId)
  const index = spatial.index(city.map, city.entities)
  return {
    entity,
    name: def?.name ?? entity.defId,
    terrain: index.terrainAt(entity.position.x, entity.position.y),
    production: entityProduction(entity, city, registry, spatial),
  }
}

export interface PlacementPreview {
  readonly placeability: Placeability
  /** What the building *would* produce if placed at (x, y) — the live adjacency preview. */
  readonly forecast: readonly OutputBreakdown[]
}

/**
 * The live placement preview for a hovered tile (§9.3): is it valid, and what would
 * the building produce there (its forest-adjacency forecast). Computed from a
 * hypothetical entity at (x, y) using the same modifier path production uses.
 */
export function placementPreview(
  city: CityState,
  defId: string,
  x: number,
  y: number,
): PlacementPreview {
  const placeability = canPlace(city, defId, x, y, registry, spatial)
  // Forecast at *full* staffing so the preview shows the building's rated output +
  // adjacency (a just-placed building has 0 workers, which would read as 0 — M3).
  const workers = workforceCapacity(registry.findBuilding(defId))
  const hypothetical: EntityState = { id: '__preview__', defId, position: { x, y }, workers }
  return { placeability, forecast: entityProduction(hypothetical, city, registry, spatial) }
}

/** The live move preview for a hovered tile: is it a valid target, and the forecast there. */
export function movePreview(
  city: CityState,
  entityId: string,
  x: number,
  y: number,
): PlacementPreview {
  const placeability = canMove(city, entityId, x, y, registry, spatial)
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return { placeability, forecast: [] }
  const hypothetical: EntityState = { ...entity, position: { x, y } }
  return { placeability, forecast: entityProduction(hypothetical, city, registry, spatial) }
}
