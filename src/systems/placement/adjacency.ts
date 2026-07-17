// Terrain adjacency — the FIRST live modifier source (D4), and the proof that M1's
// modifier architecture was right: a building's placement changes its production
// with zero special-case math. Production applies whatever modifiers it's handed;
// this module *is* the source, derived purely from the building's data-driven
// adjacency profile and the terrain around it. No `if (id === 'lumber_camp')`, no
// `if (terrain === 'forest')` — the rule is authored on the def, read generically.
//
// One modifier is emitted per matching terrain rule, tagged type "adjacency" so the
// stack sums them additively within that type (§3.13) and the same data drives both
// the effective rate and the legibility breakdown ("+30% adjacency — forest ×3").

import type { CityState, EntityState, GridPosition } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import type { SpatialIndex } from '../../engine/spatial/spatialIndex'
import type { Modifier } from '../../engine/modifiers/modifierStack'

export const ADJACENCY_MODIFIER_TYPE = 'adjacency'

/** How many orthogonal neighbours of `position` have terrain `terrainId`. */
export function countAdjacentTerrain(
  index: SpatialIndex,
  position: GridPosition,
  terrainId: string,
): number {
  let count = 0
  for (const n of index.orthogonalNeighbors(position.x, position.y)) {
    if (index.terrainAt(n.x, n.y) === terrainId) count++
  }
  return count
}

/**
 * The adjacency modifiers for one placed entity, from its def's `adjacencyBonuses`
 * and the surrounding terrain. Empty when the building has no adjacency profile or
 * no qualifying neighbours — in which case production runs at base rate (the
 * "no adjacency → no bonus" guarantee). Uses the cached spatial index (not a
 * per-call rebuild).
 */
export function adjacencyModifiers(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Modifier[] {
  const def = registry.findBuilding(entity.defId)
  if (!def?.adjacencyBonuses?.length) return []

  const index = spatial.index(city.map, city.entities)
  const modifiers: Modifier[] = []
  for (const bonus of def.adjacencyBonuses) {
    const count = countAdjacentTerrain(index, entity.position, bonus.terrain)
    if (count === 0) continue
    modifiers.push({
      type: ADJACENCY_MODIFIER_TYPE,
      op: 'percent',
      value: bonus.percentPerTile * count,
      source: bonus.terrain,
    })
  }
  return modifiers
}
