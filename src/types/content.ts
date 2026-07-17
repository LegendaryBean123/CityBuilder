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

/**
 * Composition over inheritance (§1.3): a building is a bag of components, not a
 * subclass. For M1 the only component is Producer. New behaviours (Consumer,
 * Housing, Workforce…) arrive as new component types + systems, never by editing
 * this one.
 */
export interface ProducerComponent {
  readonly kind: 'producer'
  /** What this building emits each second at full effectiveness, before modifiers. */
  readonly outputs: ReadonlyArray<{ readonly resourceId: string; readonly ratePerSec: number }>
}

export type BuildingComponent = ProducerComponent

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
}

/** The immutable content catalog, assembled from `content/` and validated at load. */
export interface ContentCatalog {
  readonly resources: ReadonlyArray<ResourceDef>
  readonly buildings: ReadonlyArray<BuildingDef>
  readonly terrain: ReadonlyArray<TerrainDef>
}
