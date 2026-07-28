// Zoning — building-to-building adjacency (M10, D27), and the *third* modifier source to prove
// the same seam after terrain adjacency (D11) and the Market aura (D14). Where those ask "what
// terrain is beside me?" and "what auras cover me?", this asks **"what has my neighbour built?"**
// — the second half of the GDD's two-sided adjacency (§36: a building has likes *and* dislikes).
//
// Why it matters more than its size suggests: a one-sided "put synergistic things together"
// system degenerates into one giant blob. Signed neighbour rules force a real spatial tradeoff —
// industry wants its supplier close and its neighbours' houses far — so the optimal city grows
// *structure* (a working quarter separated from a residential one) instead of an undifferentiated
// mass. That is the shape the "beautiful, legible city" fantasy needs.
//
// And it is the mechanism behind M10's headline feeling. Each rule carries an ordinary
// `Requirement[]` gate, so an era can switch a whole family of rules on at once: the moment the
// city charters the Town, tiles that were neutral for hours start scoring, and the layout the
// player spent those hours perfecting is suddenly worth re-solving. No layout is destroyed and
// nothing is taken away (GDD §55) — the board simply means something new.
//
// Like every source it is a pure function returning `Modifier[]` for one entity, tagged with a
// distinct `type` so the D4 stack sums zoning contributions among themselves and multiplies them
// against adjacency/market/staffing/tech. No `if (id === 'workshop')` anywhere: the rules are data.

import type { CityState, EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import type { Modifier } from '../../engine/modifiers/modifierStack'
import { meetsAll } from '../unlocks/unlocks'

/** Distinct modifier `type` so zoning sums among itself then multiplies across the stack (D4). */
export const ZONING_MODIFIER_TYPE = 'zoning'

/**
 * The zoning modifiers acting on one placed entity, from its def's `neighborBonuses` and what
 * currently sits orthogonally beside it. Empty when the building declares no rules, when none of
 * its rules are active yet (the era hasn't arrived), or when no matching neighbour is adjacent —
 * in which case production runs exactly as it did before M10.
 *
 * Uses the cached spatial index's O(1) `entityAt`, so the whole pass is O(4) per producer rather
 * than a scan of the entity list per neighbour — the difference between O(N) and O(N²) over a
 * dense board.
 */
export function zoningModifiers(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Modifier[] {
  const def = registry.findBuilding(entity.defId)
  if (!def?.neighborBonuses?.length) return []

  // Only rules whose gate is satisfied contribute. Evaluated per call rather than precomputed
  // because the gate is the ordinary Requirement vocabulary — it can key on era, tech, or
  // population, and the read-side rates memo already keys on everything that can change them.
  const active = def.neighborBonuses.filter((rule) => meetsAll(rule.requires, city, registry))
  if (active.length === 0) return []

  const index = spatial.index(city.map, city.entities)
  const neighbors = index.orthogonalNeighbors(entity.position.x, entity.position.y)

  // Count adjacent buildings by def once, then score each rule against that tally — so a
  // building with several rules still touches each neighbouring tile exactly once.
  const counts = new Map<string, number>()
  for (const n of neighbors) {
    const occupant = index.entityAt(n.x, n.y)
    if (!occupant) continue
    counts.set(occupant.defId, (counts.get(occupant.defId) ?? 0) + 1)
  }
  if (counts.size === 0) return []

  const modifiers: Modifier[] = []
  for (const rule of active) {
    const count = counts.get(rule.defId) ?? 0
    if (count === 0) continue
    modifiers.push({
      type: ZONING_MODIFIER_TYPE,
      op: 'percent',
      value: rule.percentPerNeighbor * count,
      // The neighbour's def id, so the legibility panel can name the cause ("house ×2 −30%")
      // from the same data the sim scored — no second lookup, no chance of drift.
      source: rule.defId,
    })
  }
  return modifiers
}
