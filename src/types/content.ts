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
  // A technology node has been researched (M9, D25). The DAG edge of the tech tree and the
  // gate for tech-locked buildings — the same predicate, evaluated against the stored
  // unlocked-node set on CityState. This is D16's promised extension: the tech tree *reuses*
  // the requirement vocabulary rather than adding a parallel prerequisite system.
  | { readonly kind: 'techUnlocked'; readonly techId: string }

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

/**
 * What a technology's modifier node boosts (M9). Data, not code: the tech modifier source
 * reads this to decide whether a given producer is affected, exactly as terrain-adjacency and
 * the market aura are data-driven. Kept deliberately at *producer* granularity (which
 * buildings), not per-flow, so the M7 recipe-ratio invariant holds — a boosted producer scales
 * its whole recipe (inputs and outputs together), like every existing modifier source (D23).
 */
export type TechModifierTarget =
  // Every producer in the city (a global economy-wide boost).
  | { readonly kind: 'allProduction' }
  // Only producers whose outputs include this resource (e.g. "+30% to Tool makers").
  | { readonly kind: 'producesResource'; readonly resourceId: string }

/** One effect of a modifier node: a percent bonus applied through the D4 stack to a target set. */
export interface TechModifier {
  /** Additive-within-the-`tech`-type percent (0.3 = +30%); composes multiplicatively across types. */
  readonly percent: number
  readonly target: TechModifierTarget
}

/**
 * A technology *node* (M9, §6.6) — a data row in the research DAG. Effects are expressed as
 * data: `modifiers` push `type:'tech'` sources onto the modifier stack, and unlocks are the
 * inverse of a building's `requires: [{kind:'techUnlocked'}]` gate — so a node reshapes the
 * economy through the existing modifier + unlock seams, never engine logic. Prerequisites are
 * a `Requirement[]` (the DAG edges are `techUnlocked` requirements), reusing the M4 evaluator.
 */
export interface TechDef {
  readonly id: string
  readonly name: string
  /** One-line effect description for the tree UI (Pillar 5 legibility — no blind picks). */
  readonly description: string
  /** Display lane in the tree UI (e.g. 'industry', 'science'). Grouping only — no logic reads it. */
  readonly branch: string
  /**
   * Era tier (M9 ships tier 1; the field is the seam M10 toggles into visibility). Purely a
   * reveal gate later — no M9 logic branches on it, so eras stay an additive layer above tech.
   */
  readonly tier: number
  /** Research cost, keyed by resource ID (RP, and optionally more). Debited on research (economy). */
  readonly cost: Readonly<Record<string, number>>
  /**
   * DAG prerequisites + any gates (M9). `techUnlocked` requirements are the edges of the tree;
   * other kinds (population/resourceAmount/buildingCount) gate a node on world state. Absent →
   * a root node. Evaluated by the same generic predicate buildings use (D16).
   */
  readonly requires?: ReadonlyArray<Requirement>
  /**
   * Mutually-exclusive keystone fork (M9, GDD §65): researching any node in a group permanently
   * locks its siblings *this run* (a balanced sidegrade, never a trap — §68). Absent → not a fork.
   */
  readonly exclusiveGroup?: string
  /** Modifier-node effects pushed onto the stack when unlocked (M9). Absent → a pure unlock node. */
  readonly modifiers?: ReadonlyArray<TechModifier>
}

/** The immutable content catalog, assembled from `content/` and validated at load. */
export interface ContentCatalog {
  readonly resources: ReadonlyArray<ResourceDef>
  readonly buildings: ReadonlyArray<BuildingDef>
  readonly terrain: ReadonlyArray<TerrainDef>
  /**
   * The technology-tree node definitions (M9). Optional and absent-safe: a catalog with no tech
   * tree is valid substrate (a pre-M9 game, a mod with no research), treated as an empty tree.
   */
  readonly technologies?: ReadonlyArray<TechDef>
}
