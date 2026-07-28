// Game state: plain, serializable data partitioned by *lifetime* (Meta ▸ World ▸
// City ▸ Entity), per TDD §6.8. No methods, no class instances, no functions —
// behaviour lives in systems, so this tree serializes and migrates cleanly.
//
// Layering by lifetime is what makes future features cheap: prestige = clear
// CityState, keep MetaState; multiple cities = WorldState holds an array.

import type { StatAggregates } from './stats'

/** Seeded RNG cursor (D2). Lives in state so the sim is deterministic *and* saved. */
export interface RngState {
  readonly seed: number
  /** How many values have been drawn; advancing is pure (see engine/rng). */
  readonly cursor: number
}

/** A tile coordinate on the board (M2). Plain data — the spatial source of truth. */
export interface GridPosition {
  readonly x: number
  readonly y: number
}

/**
 * The board's terrain (M2): a fixed-size square grid, stored row-major so a tile's
 * terrain id is `tiles[y * width + x]`. Terrain ids are string references into the
 * content registry (D6) — logic reads what the terrain *is*, never a hardcoded id.
 * Generated deterministically from the seed at city creation; part of saved state.
 */
export interface MapState {
  readonly width: number
  readonly height: number
  /** Terrain id per tile, row-major (`tiles[y*width + x]`). Length === width*height. */
  readonly tiles: ReadonlyArray<string>
}

/** A live resource balance (the ledger row), distinct from its ResourceDef. */
export interface ResourceState {
  readonly amount: number
  readonly cap: number
}

/** Resource balances keyed by resource ID. */
export type ResourceLedger = Readonly<Record<string, ResourceState>>

/**
 * A specific building in the world. Instances store their def ID (not a copy of
 * the def) plus runtime state. In M2 every entity is *placed* — it holds a board
 * position (unplaced buildings live in `inventory` as def-id counts, not entities).
 */
export interface EntityState {
  readonly id: string
  readonly defId: string
  readonly position: GridPosition
  /**
   * Assigned workers (M3), 0..the def's workforce capacity. Co-located with the
   * building so removal frees its workers automatically (the derived `assigned`
   * count sums this) and spatial undo restores staffing exactly. 0 for buildings
   * with no workforce component (houses) or an unstaffed producer.
   */
  readonly workers: number
}

/** Unplaced buildings: how many of each def the player owns, waiting to be placed. */
export type Inventory = Readonly<Record<string, number>>

/**
 * Research progress (M9, D25) — the stored, per-run technology state that D16 promised ("until
 * M9 introduces genuinely permanent (stored) tech unlocks"). Lives in CityState because it is
 * prestige-resettable (TDD §3.9/§6.8). Sticky within a run: once a node is unlocked it stays
 * unlocked (unlike M4's derived, non-sticky building gates). Research Points themselves are a
 * normal resource in the ledger — only the unlocked-node set is bespoke state.
 */
export interface ResearchState {
  /** Ids of technology nodes researched this run. Order-independent set (kept as an array to
   *  stay plain serializable data — no Set in saved state). The tech modifier source and the
   *  `techUnlocked` requirement read it; nothing in the sim writes it except the research intent. */
  readonly unlocked: ReadonlyArray<string>
}

/**
 * Era progress (M10, D26) — the macro progression tier this run has reached. Lives in CityState
 * because it is prestige-resettable (TDD §3.10/§6.8), and is deliberately *just an id*: the era's
 * order, name, gate, and everything it reveals are content (an `EraDef`), so the saved state
 * carries a pointer, never a copy (§6 "no model embeds another's full data"). Sticky and
 * monotonic — nothing in the sim ever moves an era backwards.
 */
export interface EraState {
  /** Id of the current era. Resolves to an `EraDef`; an unresolvable id hydrates to the start. */
  readonly currentId: string
}

/**
 * One reversible spatial action (D5). Stored as the data needed to *invert* the op
 * — undo pops the newest and applies its inverse. Spatial-only: the economy keeps
 * ticking and is never rolled back. Plain serializable data (part of city state).
 */
export type SpatialUndoEntry =
  // undo a place → remove the entity + return it to inventory
  | { readonly kind: 'place'; readonly entityId: string; readonly defId: string }
  // undo a move → put the entity back where it was
  | { readonly kind: 'move'; readonly entityId: string; readonly from: GridPosition }
  // undo a remove → recreate the entity as it was + take it back out of inventory
  | { readonly kind: 'remove'; readonly entity: EntityState }

/**
 * The prestige-resettable run: one city's map, resources, entities, inventory, and
 * spatial-undo history. (Citizens/tech/era/threats are later milestones — their
 * slots stay absent until built; tolerant save loading defaults them.)
 */
export interface CityState {
  /** The board's terrain, generated deterministically from the seed (M2). */
  readonly map: MapState
  readonly resources: ResourceLedger
  /** Placed buildings (each carries its board position). */
  readonly entities: ReadonlyArray<EntityState>
  /** Bought-but-unplaced buildings, by def id (§3.6). */
  readonly inventory: Inventory
  /**
   * Total citizens (M3): an aggregate integer pool, not individual sims (GDD §44).
   * `assigned` (= Σ entity.workers) and `idle` (= population − assigned) are
   * *derived*, never stored. Grows/declines on food + housing via the citizens
   * system; never falls below the housing-derived floor (D12, no death spiral).
   */
  readonly population: number
  /**
   * Growth accumulator (M3): a signed float that integrates food/housing pressure.
   * Crossing +GROWTH_SECONDS adds a citizen; crossing −DECLINE_SECONDS removes one.
   * Kept separate from `population` so the count stays a clean integer for staffing.
   */
  readonly growth: number
  /** Monotonic counter for deterministic entity IDs (never Math.random/uuid). */
  readonly nextEntityId: number
  /** Bounded stack of reversible spatial ops, newest last (D5). */
  readonly undo: ReadonlyArray<SpatialUndoEntry>
  readonly rng: RngState
  /**
   * Research progress (M9) — the stored unlocked-tech set for this run. Read by the tech
   * modifier source and the `techUnlocked` requirement; written only by the research intent.
   * Prestige-resettable (part of CityState), tolerant-defaulted on load for pre-M9 saves.
   */
  readonly research: ResearchState
  /**
   * The era this run has reached (M10) — the macro progression lens. Read by the `eraAtLeast`
   * requirement (which reveals buildings, technologies, and zoning rules) and written only by
   * the advance-era intent. Tolerant-defaulted to the starting era for pre-M10 saves.
   */
  readonly era: EraState
  /**
   * Per-run statistics aggregate (M8, D3) — production totals, peaks, timing for *this* run.
   * Written only by the read-only stats tick step, never read by any other system, so it can
   * never influence the sim; reset with the rest of CityState on prestige. Saved.
   */
  readonly stats: StatAggregates
}

/** Container for one-or-many cities (an array later; a single city for now). */
export interface WorldState {
  readonly city: CityState
}

/** Lifetime layer: survives prestige. Aggregates/unlocks/settings + reserved slots. */
export interface MetaState {
  /** Reserved for player settings; empty in M1. */
  readonly settings: Readonly<Record<string, never>>
  /**
   * Lifetime statistics aggregate (M8, D3) — the same shape as the per-run copy but never
   * reset, so it accumulates across prestige runs. The home of "lifetime wood produced",
   * peak-ever population, etc.; the read-only stats tick step is its only writer. Saved.
   */
  readonly stats: StatAggregates
}

/** The whole authoritative game state — the thing that gets saved. */
export interface GameState {
  /** Simulation time in whole ticks elapsed (not wall-clock). */
  readonly tick: number
  readonly meta: MetaState
  readonly world: WorldState
}
