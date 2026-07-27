// Content definitions (D6): immutable, shipped *templates* for a kind of thing.
// Authored as plain TypeScript typed-data in a JSON-serializable shape (no logic,
// no functions, no class instances) so a runtime JSON loader can replace the
// TS modules when the mod seam lands — see TDD §6. Instances (in state/) reference
// these by string ID and never embed their data.

/** A resource *kind* (the catalog entry), not a live balance. */
export interface ResourceDef {
  readonly id: string
  readonly name: string
  /** Storage cap for a fresh city. Overflow above the cap is wasted (GDD brake). */
  readonly baseCap: number
}

/**
 * A terrain *kind* (M2, D6). Terrain is data so future biomes are additive and the
 * generator/placement logic reads what a tile *is*, never a hardcoded id. Natural
 * features (forest, rock, water) are not buildable — you build *next to* them.
 */
export interface TerrainDef {
  readonly id: string
  readonly name: string
  /** Whether a building may be placed on this tile. */
  readonly buildable: boolean
}

/**
 * One terrain adjacency rule on a building (M2). Orthogonally-adjacent tiles of
 * `terrain` each contribute `percentPerTile` to the building's production, summed
 * additively within the modifier stack's "adjacency" type (D4). Expressed as data
 * so the *rule* is authored, not branched on: the modifier source reads this
 * profile for any building — there is no `if (id === 'lumber_camp')` anywhere.
 */
export interface TerrainAdjacencyBonus {
  /** Terrain id whose adjacent tiles grant the bonus (references a TerrainDef). */
  readonly terrain: string
  /** Additive production bonus per adjacent tile (0.1 = +10% each). */
  readonly percentPerTile: number
}

/** One side of a recipe: a resource id and its per-second rate at full effectiveness. */
export interface ResourceFlow {
  readonly resourceId: string
  readonly ratePerSec: number
}

/**
 * Composition over inheritance (§1.3): a building is a bag of components, not a
 * subclass. M1 shipped Producer; M3 adds Workforce (staffable slots) and Housing
 * (population capacity). New behaviours arrive as new component types + systems,
 * never by editing an existing one.
 *
 * A Producer is a *recipe* (M7): it turns `inputs` into `outputs` each second at
 * full effectiveness, before modifiers. The modifier stack scales the whole recipe
 * as one throughput, so inputs and outputs stay in ratio (a +40%-adjacency Sawmill
 * consumes +40% Wood and makes +40% Planks). `inputs` absent/empty → a *raw
 * extractor* (Lumber Camp, Farm, Quarry) that conjures its output from the terrain;
 * `inputs` present → a *refined* producer (Sawmill, Workshop) that starves when its
 * inputs run dry. This is the whole of production chains — data on the def, not a
 * new engine branch (D23): the production system reads `inputs`/`outputs` the same
 * generic way for every producer, with no `if (id === 'sawmill')` anywhere.
 */
export interface ProducerComponent {
  readonly kind: 'producer'
  /**
   * Resources consumed each second at full effectiveness (the recipe's left side).
   * Absent/empty → a raw extractor with no inputs. Multiple entries → a multi-input
   * factory that needs *all* of them present to run (the Workshop's Planks + Stone).
   */
  readonly inputs?: ReadonlyArray<ResourceFlow>
  /** What this building emits each second at full effectiveness, before modifiers (the recipe's right side). */
  readonly outputs: ReadonlyArray<ResourceFlow>
}

/**
 * Staffable slots (M3). A building with a Workforce component produces in
 * proportion to how many of its `capacity` slots are filled — linear to the cap
 * (P1). The staffing effectiveness is applied as a `type:'staffing'` modifier
 * source (not bespoke math), so it composes through the D4 stack with adjacency.
 * A producer *without* this component runs at base rate (always on).
 */
export interface WorkforceComponent {
  readonly kind: 'workforce'
  /** Maximum workers this building employs. Full staffing ⇒ base (100%) output. */
  readonly capacity: number
}

/**
 * Population capacity (M3). Houses provide the housing that caps sustainable
 * population; the citizens system sums this across placed buildings. Pure data —
 * "how many people can live here", read generically (no `if (id === 'house')`).
 */
export interface HousingComponent {
  readonly kind: 'housing'
  /** Population slots this building contributes to the city's housing capacity. */
  readonly capacity: number
}

/**
 * A radius-projected production aura (M4, D14) — the *second* adjacency rule after
 * M2's orthogonal terrain adjacency (D11). A building with a ServiceAura boosts the
 * production of every other building within `radius` (Chebyshev) tiles. Like terrain
 * adjacency it is data, not code: a new source `systems/placement/market` reads this
 * component, reuses the spatial service's radius query, and emits one
 * `type:'market'` modifier per covering aura — so two adjacency systems coexist
 * through the same D4 stack (composing multiplicatively with terrain + staffing),
 * with no bespoke spatial math and no `if (id === 'market')`.
 */
export interface ServiceAuraComponent {
  readonly kind: 'service_aura'
  /** Chebyshev radius the aura reaches (1 → the surrounding 3×3 ring, etc.). */
  readonly radius: number
  /** Additive production bonus granted to each in-range building (0.15 = +15%). */
  readonly percent: number
}

export type BuildingComponent =
  ProducerComponent | WorkforceComponent | HousingComponent | ServiceAuraComponent

/**
 * A generic, data-driven prerequisite (M4, R5) — the reusable primitive behind
 * building unlocks now and M9's technology-tree gating later. A requirement is a
 * predicate over game state, evaluated generically (`systems/unlocks`) with no
 * per-content branching. The union is *extensible by addition*: M9 adds a
 * `techUnlocked` kind reading its stored node set, so the tech tree *reuses* this
 * vocabulary as prerequisites rather than replacing the unlock system (R5).
 */
export type Requirement =
  // At least `min` buildings placed on the board (optionally of a specific def).
  | { readonly kind: 'buildingCount'; readonly min: number; readonly defId?: string }
  // City population has reached `min`.
  | { readonly kind: 'population'; readonly min: number }
  // The player has ever accumulated at least `min` of a resource's current amount.
  | { readonly kind: 'resourceAmount'; readonly resourceId: string; readonly min: number }

/** A building *kind*. Its recipe/behaviour lives entirely in data (D6). */
export interface BuildingDef {
  readonly id: string
  readonly name: string
  /** Purchase cost, keyed by resource ID. Debited on buy (economy). */
  readonly cost: Readonly<Record<string, number>>
  readonly components: ReadonlyArray<BuildingComponent>
  /**
   * Terrain adjacency rules (M2). Absent → the building ignores its surroundings.
   * The Lumber Camp's forest bonus is the first live modifier source (D4).
   */
  readonly adjacencyBonuses?: ReadonlyArray<TerrainAdjacencyBonus>
  /**
   * Unlock prerequisites (M4, R5). Absent/empty → available from the start (Lumber
   * Camp, House, Farm). All requirements must hold for the building to appear in the
   * buy catalog; evaluation is purely derived (no stored unlocked-set), so a gate is
   * a data edit, not code. M9's tech tree extends the Requirement vocabulary.
   */
  readonly requires?: ReadonlyArray<Requirement>
}

/** The immutable content catalog, assembled from `content/` and validated at load. */
export interface ContentCatalog {
  readonly resources: ReadonlyArray<ResourceDef>
  readonly buildings: ReadonlyArray<BuildingDef>
  readonly terrain: ReadonlyArray<TerrainDef>
}
