// Market radius aura — the SECOND adjacency rule (M4, D14), and the proof that the
// modifier stack carries more than one spatial system at once. Where M2's terrain
// adjacency (adjacency.ts) reads the tiles *around* a building, a Market projects a
// production bonus *outward* to every other building within a Chebyshev radius. Both
// arrive the same way: as modifier sources, tagged with distinct `type`s, composing
// through the D4 stack (`base × (1+Σadjacency%) × (1+Σmarket%) × (workers/cap)`).
//
// No bespoke spatial math: coverage is answered by the shared spatial service's
// `tilesInRadius` query (the same primitive districts/logistics will use later), and
// the aura's shape lives entirely in the building's ServiceAura data — no
// `if (id === 'market')` anywhere.

import type { CityState, EntityState } from '../../types/state'
import type { BuildingDef, ServiceAuraComponent } from '../../types/content'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import type { Modifier } from '../../engine/modifiers/modifierStack'

export const MARKET_MODIFIER_TYPE = 'market'

/** The service-aura component of a building def, or undefined if it projects none. */
export function serviceAuraOf(def: BuildingDef | undefined): ServiceAuraComponent | undefined {
  if (!def) return undefined
  for (const c of def.components) if (c.kind === 'service_aura') return c
  return undefined
}

/**
 * The market/aura modifiers acting on one placed entity: one `type:'market'` percent
 * per aura building whose radius covers this entity's tile. Empty when no aura reaches
 * it (production then runs on terrain + staffing alone). A building never buffs itself.
 *
 * Coverage is the spatial service's radius query — reused, not re-derived: an aura at
 * (mx,my) covers exactly the tiles `tilesInRadius(mx,my,radius)` returns, so we test
 * membership of the target's tile in that set. Same modifier value drives the
 * effective rate and the legibility breakdown ("+15% market").
 */
export function marketModifiers(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Modifier[] {
  const index = spatial.index(city.map, city.entities)
  const modifiers: Modifier[] = []

  for (const source of city.entities) {
    if (source.id === entity.id) continue
    const aura = serviceAuraOf(registry.findBuilding(source.defId))
    if (!aura) continue

    const covered = index.tilesInRadius(source.position.x, source.position.y, aura.radius)
    const reaches = covered.some((t) => t.x === entity.position.x && t.y === entity.position.y)
    if (!reaches) continue

    modifiers.push({
      type: MARKET_MODIFIER_TYPE,
      op: 'percent',
      value: aura.percent,
      source: source.defId,
    })
  }
  return modifiers
}
