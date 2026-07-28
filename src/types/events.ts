// Domain events (D7): emitted during a tick, delivered synchronously to read-only
// subscribers *after* the pure step returns. Events are transient data (never
// saved). Subscribers observe (autosave, later: stats/achievements) — they may
// not mutate state or emit further events, so there are no in-tick cascades and
// determinism holds. `simulate()` collects events as plain data and stays pure;
// the driver publishes them to the bus.

/** A producer emitted resource this tick (feeds future stats + UI juice). */
export interface ResourceProducedEvent {
  readonly type: 'resourceProduced'
  readonly resourceId: string
  readonly amount: number
}

/**
 * A resource was drawn down by the sim this tick — a recipe input consumed by a
 * producer (M7 chains) or food eaten by the population (M3). The symmetric partner of
 * `resourceProduced`: together they let the stats backbone (M8) track produced vs
 * consumed per resource without polling the ledger. `amount` is the positive quantity
 * removed (never the signed ledger delta).
 */
export interface ResourceConsumedEvent {
  readonly type: 'resourceConsumed'
  readonly resourceId: string
  readonly amount: number
}

/** Player gathered by hand. */
export interface ResourceGatheredEvent {
  readonly type: 'resourceGathered'
  readonly resourceId: string
  readonly amount: number
}

/** A building purchase succeeded (credited to inventory) — triggers autosave. */
export interface BuildingBoughtEvent {
  readonly type: 'buildingBought'
  readonly defId: string
}

/** A building was placed on the board — a meaningful change (autosave, later stats). */
export interface BuildingPlacedEvent {
  readonly type: 'buildingPlaced'
  readonly defId: string
  readonly entityId: string
  readonly x: number
  readonly y: number
}

/** A placed building was moved. */
export interface BuildingMovedEvent {
  readonly type: 'buildingMoved'
  readonly entityId: string
  readonly x: number
  readonly y: number
}

/** A placed building was removed (returned to inventory). */
export interface BuildingRemovedEvent {
  readonly type: 'buildingRemoved'
  readonly entityId: string
}

/**
 * A building's assigned-worker count changed (M3). A manual assign/unassign is ±1; a
 * building removal or a famine-driven decline frees several at once, so `delta` can be
 * < −1 (all its workers leave in one event). Positive = workers added, negative = freed.
 */
export interface WorkerAssignmentChangedEvent {
  readonly type: 'workerAssignmentChanged'
  readonly entityId: string
  readonly delta: number
}

/** Population changed this tick (birth: delta +1, death: delta −1) — feeds stats/UI (M3). */
export interface PopulationChangedEvent {
  readonly type: 'populationChanged'
  readonly delta: number
  readonly population: number
}

/** The board was expanded (M4) — a meaningful change (autosave, later stats). */
export interface LandExpandedEvent {
  readonly type: 'landExpanded'
  readonly width: number
  readonly height: number
}

/**
 * A production tick completed (dt > 0), stamped with the new sim `tick` and the settled
 * `population`. A once-per-tick heartbeat on the bus (M8): the stats ring buffer samples on
 * it and the aggregator tracks peak/graphed population from it — an event, not a poll of live
 * state, so peak population is correct even for a city that never births/dies. Intent-only
 * dt = 0 dispatches do not advance the clock, so they emit no tick. The `population` snapshot
 * is read-only data an observer consumes; it is never a back-channel into the sim.
 */
export interface TickEvent {
  readonly type: 'tick'
  readonly tick: number
  /** Population at the end of this tick — the peak-population source and the graph's y-value. */
  readonly population: number
}

/**
 * A technology node was researched (M9). The seam later systems subscribe to: achievements
 * ("research N techs", M16), the advisor, era reveals (M10), and the M8 stats counter — all
 * without the tech system knowing they exist. Read-only like every event (D7).
 */
export interface TechUnlockedEvent {
  readonly type: 'techUnlocked'
  readonly techId: string
}

/**
 * The city advanced to a new era (M10) — the milestone's canonical progression signal, and the
 * single highest-value event in the vocabulary (TDD §3.10: "a high-value event many systems and
 * the UI listen to"). It is a *notification*, not a mechanism: the era transition itself is the
 * state change, and every reveal (buildings, technologies, zoning rules) is a derived
 * `eraAtLeast` read — so nothing breaks if a subscriber is absent, and a new reaction (a
 * celebratory banner, an achievement, an era-scoped threat arming in M14) is added by
 * subscribing, never by editing the era system. Read-only like every event (D7).
 */
export interface EraAdvancedEvent {
  readonly type: 'eraAdvanced'
  /** The era left behind. */
  readonly fromEraId: string
  /** The era now in force — what `eraAtLeast` gates will compare against from here. */
  readonly toEraId: string
}

export type SimEvent =
  | ResourceProducedEvent
  | ResourceConsumedEvent
  | ResourceGatheredEvent
  | BuildingBoughtEvent
  | BuildingPlacedEvent
  | BuildingMovedEvent
  | BuildingRemovedEvent
  | WorkerAssignmentChangedEvent
  | PopulationChangedEvent
  | LandExpandedEvent
  | TechUnlockedEvent
  | EraAdvancedEvent
  | TickEvent
