// Tech query API (M9, §3.9): the read layer the UI and later systems depend on, so nobody
// inspects raw research state or re-derives node status. Pure functions over CityState + the
// registry. `techDepth`/`unlockedTechIds` are the seam M10's advancement gate queries ("a
// tech-depth milestone", GDD §55) and M16 achievements read — building it here means those are
// additive queries, not new bookkeeping.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { meetsRequirement, describeRequirement } from '../unlocks/unlocks'
import { techAvailability, type TechAvailability } from './tech'

/** A per-node view model for the tree UI — everything a node's row needs, none of it recomputed downstream. */
export interface TechNodeView {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly branch: string
  readonly tier: number
  readonly cost: Readonly<Record<string, number>>
  readonly availability: TechAvailability
  /** The fork this node belongs to, if any (siblings render as "pick one"). */
  readonly exclusiveGroup?: string
  /** Prereq tech ids (the DAG edges into this node) — for ordering/drawing the tree. */
  readonly prereqTechIds: readonly string[]
  /** Human-readable unmet prerequisites (empty when all met) — the "locked because…" reason. */
  readonly unmetRequirements: readonly string[]
}

/** The whole tree as view models, in catalog order (branches/tiers are display grouping). */
export function techTreeView(city: CityState, registry: ContentRegistry): TechNodeView[] {
  return registry.allTech().map((def) => {
    const unmet = (def.requires ?? [])
      .filter((r) => !meetsRequirement(r, city, registry))
      .map((r) => describeRequirement(r, registry))
    const prereqTechIds = (def.requires ?? [])
      .filter((r): r is { kind: 'techUnlocked'; techId: string } => r.kind === 'techUnlocked')
      .map((r) => r.techId)
    return {
      id: def.id,
      name: def.name,
      description: def.description,
      branch: def.branch,
      tier: def.tier,
      cost: def.cost,
      availability: techAvailability(city, def.id, registry),
      exclusiveGroup: def.exclusiveGroup,
      prereqTechIds,
      unmetRequirements: unmet,
    }
  })
}

/** The unlocked-node set (M10/M16 read this). Order-independent; returned as given. */
export function unlockedTechIds(city: CityState): readonly string[] {
  return city.research.unlocked
}

/** How many nodes are researched this run — the "tech-depth" figure M10's era gate queries. */
export function techDepth(city: CityState): number {
  return city.research.unlocked.length
}

/** Count of unlocked nodes in a branch — a finer tech-depth query for era/achievement conditions. */
export function techDepthInBranch(
  city: CityState,
  branch: string,
  registry: ContentRegistry,
): number {
  return city.research.unlocked.reduce(
    (n, id) => (registry.findTech(id)?.branch === branch ? n + 1 : n),
    0,
  )
}
