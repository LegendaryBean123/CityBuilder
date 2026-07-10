// Event bus (D7): synchronous, within-tick, read-only pub/sub. This is the seam
// that lets new *behaviour* be added by subscribing to existing events without
// editing the emitters (autosave now; stats, achievements, quests later).
//
// Determinism is protected structurally: `simulate()` does not depend on the bus
// — it returns emitted events as plain data. The driver publishes them here
// *after* the pure step has produced the next state. Subscribers therefore
// cannot influence the sim result; they only observe. The read-only contract
// (a handler receives an event and returns nothing) is reinforced by the sim
// never handing subscribers a mutable state reference.

import type { SimEvent } from '../../types/events'

/** A read-only observer. Must not mutate game state or emit further events (D7). */
export type EventHandler = (event: SimEvent) => void

export interface EventBus {
  /** Register a handler; returns an unsubscribe function. */
  subscribe(handler: EventHandler): () => void
  /** Deliver one event synchronously to every subscriber, in registration order. */
  emit(event: SimEvent): void
  /** Deliver a batch in order (convenience for a tick's collected events). */
  emitAll(events: readonly SimEvent[]): void
}

export function createEventBus(): EventBus {
  const handlers = new Set<EventHandler>()
  const emit = (event: SimEvent): void => {
    // Snapshot so a subscriber unsubscribing mid-dispatch can't skip a sibling.
    for (const handler of [...handlers]) handler(event)
  }
  return {
    subscribe(handler) {
      handlers.add(handler)
      return () => handlers.delete(handler)
    },
    emit,
    emitAll(events) {
      for (const event of events) emit(event)
    },
  }
}
