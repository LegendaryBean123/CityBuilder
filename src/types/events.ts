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

export type SimEvent =
  | ResourceProducedEvent
  | ResourceGatheredEvent
  | BuildingBoughtEvent
  | BuildingPlacedEvent
  | BuildingMovedEvent
  | BuildingRemovedEvent
  | WorkerAssignmentChangedEvent
  | PopulationChangedEvent
  | LandExpandedEvent
