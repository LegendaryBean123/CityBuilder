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

/** A building purchase succeeded — a "meaningful change" that triggers autosave. */
export interface BuildingBoughtEvent {
  readonly type: 'buildingBought'
  readonly defId: string
  readonly entityId: string
}

export type SimEvent = ResourceProducedEvent | ResourceGatheredEvent | BuildingBoughtEvent
