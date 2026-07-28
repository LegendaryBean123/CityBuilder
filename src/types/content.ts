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
  // The city has reached (or passed) an era (M10, D26). The era *reveal* gate: buildings,
  // technologies, and even individual modifier rules become active from an era onward.
  // Compared by the eras' `order`, not by id equality, so "from the Village onward" keeps
  // holding in the Town — which is why this is the one Requirement kind whose evaluation
  // needs the registry (era order lives in content, never denormalised into state).
  | { readonly kind: 'eraAtLeast'; readonly eraId: string }

/**
 * One *building-to-building* adjacency rule (M10, D27) — the second half of the GDD's
 * "two-sided adjacency" (§36): a building has likes *and* dislikes, and what it dislikes is
 * its neighbours, not the terrain. Orthogonally-adjacent buildings of `defId` each contribute
 * `percentPerNeighbor` (signed: negative is a nuisance penalty, positive a supply-proximity
 * bonus) to this building's throughput, summed within the `zoning` modifier type (D4).
 *
 * `requires` is what makes it an *era mechanic* rather than a permanent rule: a zoning rule
 * gated on `{kind:'eraAtLeast'}` is inert until the city advances, and then re-scores every
 * tile the player already built on. The gate is the ordinary D16 Requirement vocabulary, so
 * a rule can equally be gated on a technology or a population — no era-specific plumbing.
 */
export interface BuildingAdjacencyBonus {
  /** Building id whose adjacent copies grant (or cost) the bonus (references a BuildingDef). */
  readonly defId: string
  /** Signed production change per adjacent matching building (−0.15 = −15% each). */
  readonly percentPerNeighbor: number
  /** Gate: the rule contributes nothing until every requirement holds. Absent → always active. */
  readonly requires?: ReadonlyArray<Requirement>
}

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
   * Building-to-building adjacency rules (M10, D27) — nuisance penalties and supply-proximity
   * bonuses from *neighbouring buildings*, each optionally gated by a Requirement (typically an
   * era). Absent → the building ignores what is built beside it, exactly as before M10.
   */
  readonly neighborBonuses?: ReadonlyArray<BuildingAdjacencyBonus>
  /**
   * Unlock prerequisites (M4, R5). Absent/empty → available from the start (Lumber
   * Camp, House, Farm). All requirements must hold for the building to appear in the
   * buy catalog *and* for a purchase to succeed; evaluation is purely derived (no stored
   * unlocked-set), so a gate is a data edit, not code. M9's tech tree and M10's eras both
   * extend the Requirement vocabulary rather than adding parallel gate systems.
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

/**
 * One advancement condition (M10, D26) — a *question asked of the M8 statistics aggregate*,
 * never a peek at live simulation state. Every kind maps 1:1 onto a `systems/stats/queries`
 * function, which is what makes the era gate "queries over the measurement layer" rather than
 * bespoke progression logic (GDD §55, TDD §3.10).
 *
 * Statistics are *monotonic* — a total or a peak only ever rises — so a satisfied condition can
 * never un-satisfy itself. That is the anti-anxiety property live-state gates lack: a famine can
 * re-lock the Market's buy button (D16's accepted cost) but can never take an era back.
 *
 * The set deliberately spans playstyles so GDD §55's "core + any N of M" menu is a real choice:
 * output totals (Industry), peak population (Society), placements/expansions (spatial growth),
 * rearrangements (the cozy optimiser), tech depth (Science).
 */
export type EraCondition =
  // Σ produced of a resource over this run (`totalProduced`).
  | { readonly kind: 'totalProduced'; readonly resourceId: string; readonly min: number }
  // Σ gathered by hand of a resource (`totalGathered`) — the cold-start / manual-play lane.
  | { readonly kind: 'totalGathered'; readonly resourceId: string; readonly min: number }
  // High-water population (`peakPopulation`) — the Society lane.
  | { readonly kind: 'peakPopulation'; readonly min: number }
  // Buildings ever placed on the board — the spatial-growth lane.
  | { readonly kind: 'buildingsPlaced'; readonly min: number }
  // Buildings ever *moved* — the voluntary-rearrangement signal, i.e. the optimiser lane.
  | { readonly kind: 'buildingsMoved'; readonly min: number }
  // Land expansions bought — the wide/sprawling lane.
  | { readonly kind: 'landExpansions'; readonly min: number }
  // Technology nodes researched (`techsResearched`) — the Science lane.
  | { readonly kind: 'techsResearched'; readonly min: number }

/**
 * What it takes to *enter* an era (M10) — GDD §55's Advancement Project, as data:
 *
 *   REQUIRED core:  the one-time resource basket (`cost`) + any hard `requires` gates
 *   PLUS any N of M: `requireAnyOf` of the `conditions` menu (statistics queries)
 *
 * Core-plus-any-N is deliberate (review finding F4): requiring *all* conditions homogenises
 * every run and punishes specialisation, while a single-resource gate invites a one-track grind
 * (Risk 3). The small core keeps everyone engaged with the basics; the menu lets a specialist
 * advance through their own strengths.
 */
export interface EraAdvancement {
  /** One-time build cost of the Advancement Project, keyed by resource id. Debited on advance. */
  readonly cost: Readonly<Record<string, number>>
  /** Hard prerequisites (e.g. a keystone technology). Absent → the basket + menu are the whole gate. */
  readonly requires?: ReadonlyArray<Requirement>
  /** The choose-from menu; each entry is a statistics query (never a live-state read). */
  readonly conditions: ReadonlyArray<EraCondition>
  /** How many of `conditions` must hold. Must be ≥ 1 and ≤ `conditions.length` (validated). */
  readonly requireAnyOf: number
}

/**
 * An *era* (M10, §3.10) — the macro progression tier, and the game's coarsest lens. An era is
 * pure data: it owns no rules of its own. What an era *does* is entirely a consequence of other
 * content pointing at it through `{kind:'eraAtLeast'}` requirements — buildings that reveal,
 * technologies that open, zoning rules that switch on. That inversion is what keeps the era
 * system additive: a fourth era is a row here plus gates on the content it should reveal, with
 * no engine or system edit.
 */
export interface EraDef {
  readonly id: string
  readonly name: string
  /** One-line "what changes now" for the era panel (Pillar 5 — the new lens, stated plainly). */
  readonly description: string
  /**
   * Position in the progression, ascending and unique. The starting era is the lowest `order`;
   * `eraAtLeast` compares by this, so eras are an ordered ladder rather than a set of flags.
   */
  readonly order: number
  /**
   * What it takes to enter this era. Absent → the *starting* era (exactly one era may omit it,
   * validated at load). Every other era is entered by satisfying its own advancement gate.
   */
  readonly advancement?: EraAdvancement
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
  /**
   * The era ladder (M10). Optional and absent-safe like `technologies`: a catalog with no eras
   * is valid substrate (the pre-M10 game), and every `eraAtLeast` gate then reads as unmet.
   */
  readonly eras?: ReadonlyArray<EraDef>
}
