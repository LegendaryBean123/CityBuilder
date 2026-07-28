// Data-driven unlocks (M4, R5) — the generic prerequisite system. A building appears
// in the buy catalog once every Requirement on its def holds; the *cadence* (Quarry
// at 3 buildings, Market at population 8) is authored as data on the defs, never
// branched on here (no `if (id === 'quarry')`). This is the milestone unlock spine
// the MVP needs *and* the prerequisite primitive M9's technology tree will reuse: a
// tech node gets the same `Requirement[]`, and a new `techUnlocked` kind slots into
// the evaluator below — so the tech tree extends this system rather than replacing it.
//
// Evaluation is purely *derived* (§5.4): there is no stored unlocked-set, so a gate
// is a pure function of current state and needs no save field or migration. The cost
// is that a gate is non-sticky — dropping below `population 8` re-locks the Market's
// *buy* option (an already-placed Market stays; you own it). This is legible and
// recoverable, and the right default until M9 introduces genuinely permanent
// (stored) tech unlocks. Pure over CityState — no React, no time, no randomness.

import type { CityState } from '../../types/state'
import type { BuildingDef, Requirement } from '../../types/content'
import type { ContentRegistry } from '../../engine/registry/registry'

/**
 * Whether a single requirement holds against the current city (the generic predicate).
 *
 * The `registry` parameter arrived with M10's `eraAtLeast`: era *order* is content, never
 * denormalised into saved state (§6 "no model embeds another's full data"), so comparing
 * "am I at least in the Village?" needs the catalog. Every call site already had a registry
 * to hand, so this stayed a mechanical widening — and it makes the evaluator uniformly
 * content-aware rather than half state-only, half catalog-aware.
 */
export function meetsRequirement(
  req: Requirement,
  city: CityState,
  registry: ContentRegistry,
): boolean {
  switch (req.kind) {
    case 'buildingCount': {
      const count = req.defId
        ? city.entities.reduce((n, e) => (e.defId === req.defId ? n + 1 : n), 0)
        : city.entities.length
      return count >= req.min
    }
    case 'population':
      return city.population >= req.min
    case 'resourceAmount':
      return (city.resources[req.resourceId]?.amount ?? 0) >= req.min
    case 'techUnlocked':
      // The tech-tree edge/gate (M9): reads the stored unlocked-node set. This is where D16's
      // promised extension lands — the tech tree reuses this predicate rather than adding its own.
      return city.research.unlocked.includes(req.techId)
    case 'eraAtLeast': {
      // The era reveal gate (M10): an *order* comparison, not id equality, so a rule that opens
      // in the Village keeps holding in the Town. An unresolvable era on either side reads as
      // unmet — a missing era should hide content, never expose it by default.
      const current = registry.findEra(city.era.currentId)
      const required = registry.findEra(req.eraId)
      if (!current || !required) return false
      return current.order >= required.order
    }
    default: {
      // Exhaustiveness guard: a new Requirement kind must be handled here — the one place the
      // vocabulary grows.
      const _never: never = req
      return _never
    }
  }
}

/** Whether *all* of a set of requirements hold (an empty set → always satisfied). */
export function meetsAll(
  reqs: ReadonlyArray<Requirement> | undefined,
  city: CityState,
  registry: ContentRegistry,
): boolean {
  if (!reqs || reqs.length === 0) return true
  return reqs.every((r) => meetsRequirement(r, city, registry))
}

/** Whether a building is currently unlocked (its requirements are met). Unknown id → false. */
export function isBuildingUnlocked(
  defId: string,
  city: CityState,
  registry: ContentRegistry,
): boolean {
  const def = registry.findBuilding(defId)
  return def ? meetsAll(def.requires, city, registry) : false
}

/** The buildings currently available to buy — the data-driven catalog, in catalog order. */
export function unlockedBuildings(
  city: CityState,
  registry: ContentRegistry,
): ReadonlyArray<BuildingDef> {
  return registry.allBuildings().filter((def) => meetsAll(def.requires, city, registry))
}

/** A human-readable description of one unmet requirement, for the locked-catalog hint. */
export function describeRequirement(req: Requirement, registry: ContentRegistry): string {
  switch (req.kind) {
    case 'buildingCount':
      return req.defId
        ? `Build ${req.min}× ${registry.findBuilding(req.defId)?.name ?? req.defId}`
        : `Build ${req.min} buildings`
    case 'population':
      return `Reach population ${req.min}`
    case 'resourceAmount':
      return `Stockpile ${req.min} ${registry.findResource(req.resourceId)?.name ?? req.resourceId}`
    case 'techUnlocked':
      return `Research ${registry.findTech(req.techId)?.name ?? req.techId}`
    case 'eraAtLeast':
      return `Reach the ${registry.findEra(req.eraId)?.name ?? req.eraId}`
    default: {
      const _never: never = req
      return _never
    }
  }
}

/**
 * The unmet requirements for a locked building, as ready-to-show strings (empty when
 * the building is already unlocked). Drives the "🔒 Reach population 8" catalog label.
 */
export function unmetRequirements(
  defId: string,
  city: CityState,
  registry: ContentRegistry,
): string[] {
  const def = registry.findBuilding(defId)
  if (!def?.requires) return []
  return def.requires
    .filter((r) => !meetsRequirement(r, city, registry))
    .map((r) => describeRequirement(r, registry))
}
