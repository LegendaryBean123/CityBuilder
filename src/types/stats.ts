// Statistics types (M8, D3): the measurement layer's data shapes. Two lifetimes,
// mirroring the state tree (§6.8):
//   • Persisted aggregates — `StatAggregates` — rolled-up totals/peaks/timing. One copy
//     per run in `CityState` (reset on prestige) and one lifetime copy in `MetaState`
//     (survives prestige). Plain serializable data, so it saves and migrates like the
//     rest of the tree. A pure function of the domain-event stream — never polled from
//     live state — so live play, offline replay, and the determinism test all accrue it
//     identically.
//   • Transient samples — `StatSample` — the fixed-size ring buffer of recent per-tick
//     snapshots for live graphs. Never saved (D3): recent history is a live view, not a
//     durable record, and keeping it out of `GameState` keeps saves bounded and the
//     determinism hash stable.
//
// D3's acknowledged cost: a metric not captured here cannot be recomputed after the fact,
// so the aggregate set is chosen deliberately up front to cover the enumerated downstream
// consumers (eras M10, achievements/rating/challenges M16, prestige, balance M17).
// Extending it later is additive — a new field + a new case in the reducer, no migration.

/** Cumulative amount per resource id (e.g. wood → total produced). Sparse: absent = 0. */
export type ResourceTotals = Readonly<Record<string, number>>

/**
 * Every running total the aggregate keeps. Counts are event-derived: each is the sum of a
 * single event kind over the run/lifetime. Chosen to answer the questions eras, achievements,
 * rating, and challenges will ask without a historical replay (§3.16 risk note).
 */
export interface StatTotals {
  /** Σ produced by resource id (`resourceProduced`). Answers "total planks produced", etc. */
  readonly produced: ResourceTotals
  /** Σ consumed by resource id (`resourceConsumed`: recipe inputs + citizen food). */
  readonly consumed: ResourceTotals
  /** Σ gathered by hand by resource id (`resourceGathered` — the manual tap). */
  readonly gathered: ResourceTotals
  readonly buildingsBought: number
  readonly buildingsPlaced: number
  /** Moves of an already-placed building — the voluntary-rearrangement signal (A1). */
  readonly buildingsMoved: number
  readonly buildingsRemoved: number
  readonly landExpansions: number
  readonly births: number
  readonly deaths: number
  /** Σ positive `workerAssignmentChanged` deltas — citizens put to work over the run. */
  readonly workersAssigned: number
  /** Σ |negative deltas| — citizens freed (manual unassign, removal, famine decline). */
  readonly workersUnassigned: number
  /** Technology nodes researched (M9) — the "research N techs" figure M16 achievements read. */
  readonly techsResearched: number
}

/** High-water marks. A peak can only ever rise, so it survives the thing that set it going away. */
export interface StatPeaks {
  readonly population: number
  /** Max total resource produced across all producers in a single tick (throughput peak). */
  readonly producedPerTick: number
}

/**
 * A persisted, rolled-up statistics aggregate (D3). Held twice — per-run in `CityState`,
 * lifetime in `MetaState` — from the same reducer, so the pair is the structural basis of
 * the Reset test (prestige clears the run copy, keeps the lifetime copy). A pure fold of
 * the event stream: same events ⇒ same aggregate.
 */
export interface StatAggregates {
  /** Whole production ticks (dt > 0) observed. The rate/efficiency denominator and, at
   *  1 tick/sec, the play duration in seconds. */
  readonly ticks: number
  readonly totals: StatTotals
  readonly peaks: StatPeaks
  /**
   * Sim-ticks spent per era id (D3 "time per era"). Empty until eras land (M10): the field
   * is the reserved seam so era timing becomes a data/subscriber add against an existing
   * aggregate, not a schema change. The reducer fills it once state carries a current era.
   */
  readonly eraTicks: Readonly<Record<string, number>>
}

/**
 * One transient ring-buffer sample: a lightweight per-tick snapshot powering live graphs and
 * a recent-activity feed (D3). Never persisted. Kept deliberately small (a few scalars) so a
 * few hundred are cheap to hold and a graph can difference consecutive samples for rates.
 */
export interface StatSample {
  /** The sim tick this sample was taken at (monotonic; the x-axis for graphs). */
  readonly tick: number
  readonly population: number
  /** Total produced across all resources during this tick (throughput). */
  readonly produced: number
  /** Total consumed across all resources during this tick. */
  readonly consumed: number
}

/**
 * A basic end-of-session / end-of-run summary (M8 deliverable). Derived *entirely* from a
 * `StatAggregates` — no live-state or ring-buffer reads — so it is reproducible and can be
 * generated for either the run (`CityState.stats`) or lifetime (`MetaState.stats`).
 */
export interface SessionSummary {
  /** Sim ticks == seconds of play the aggregate covers. */
  readonly durationSeconds: number
  readonly totalProduced: number
  readonly totalConsumed: number
  readonly totalGathered: number
  /** Per-resource produced totals, for a "what you made" breakdown. */
  readonly producedByResource: ResourceTotals
  readonly buildingsBuilt: number
  readonly rearrangements: number
  readonly peakPopulation: number
  readonly peakProductionPerTick: number
  readonly births: number
  readonly deaths: number
  /** Average total production per tick over the run (0 when no ticks yet). */
  readonly averageProducedPerTick: number
}
