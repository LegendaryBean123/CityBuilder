// Game state: plain, serializable data partitioned by *lifetime* (Meta ▸ World ▸
// City ▸ Entity), per TDD §6.8. No methods, no class instances, no functions —
// behaviour lives in systems, so this tree serializes and migrates cleanly.
//
// Layering by lifetime is what makes future features cheap: prestige = clear
// CityState, keep MetaState; multiple cities = WorldState holds an array.

/** Seeded RNG cursor (D2). Lives in state so the sim is deterministic *and* saved. */
export interface RngState {
  readonly seed: number
  /** How many values have been drawn; advancing is pure (see engine/rng). */
  readonly cursor: number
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
 * the def) plus runtime state. In M1 producers are auto-placed (no grid, no
 * position — that arrives in M2) and have no per-instance runtime state yet.
 */
export interface EntityState {
  readonly id: string
  readonly defId: string
}

/**
 * The prestige-resettable run: one city's map, resources, entities, etc.
 * (Map/citizens/tech/era/threats are later milestones — their slots stay absent
 * until built; tolerant save loading defaults them.)
 */
export interface CityState {
  readonly resources: ResourceLedger
  readonly entities: ReadonlyArray<EntityState>
  /** Monotonic counter for deterministic entity IDs (never Math.random/uuid). */
  readonly nextEntityId: number
  readonly rng: RngState
}

/** Container for one-or-many cities (an array later; a single city for now). */
export interface WorldState {
  readonly city: CityState
}

/** Lifetime layer: survives prestige. Aggregates/unlocks/settings + reserved slots. */
export interface MetaState {
  /** Reserved for player settings; empty in M1. */
  readonly settings: Readonly<Record<string, never>>
}

/** The whole authoritative game state — the thing that gets saved. */
export interface GameState {
  /** Simulation time in whole ticks elapsed (not wall-clock). */
  readonly tick: number
  readonly meta: MetaState
  readonly world: WorldState
}
