// The transient statistics ring buffer (M8, D3) — a read-only event-bus subscriber (D7) that
// records a bounded stream of recent per-tick samples for live graphs and a recent-activity
// feed. This is the *transient* half of the stats backbone: it lives here in `state/`, is
// **never saved**, and is rebuilt from scratch each session. Keeping it out of `GameState`
// keeps saves bounded and leaves the determinism hash untouched (D3).
//
// It is the literal D7 subscriber: its sole input is the bus, it writes only its own store,
// and it never touches game state or emits. The persisted aggregates are handled separately
// by the in-tick stats step (systems/stats) — that split is forced by offline replay, which
// threads real ticks but never publishes to this bus, so a subscriber alone could not keep
// persisted aggregates in step (see systems/stats/stats.ts).

import { create } from 'zustand'
import type { StatSample } from '../types/stats'
import { createRing, ringPush, type RingBuffer } from '../systems/stats'
import { bus } from './runtime'

// [tuning] 300 samples = 5 minutes of per-second history — enough for a live trend graph
// without unbounded growth. Fixed, so memory is bounded regardless of session length.
export const RING_CAPACITY = 300

export interface StatisticsRingState {
  readonly samples: RingBuffer<StatSample>
}

export const useStatisticsRing = create<StatisticsRingState>(() => ({
  samples: createRing<StatSample>(RING_CAPACITY),
}))

let unsubscribe: (() => void) | null = null
// Per-tick accumulators: the bus delivers many events per tick, so we sum produced/consumed
// as they arrive and flush one sample on the tick heartbeat, then reset. Reset on stop so a
// new session never inherits a partial tick.
let pendingProduced = 0
let pendingConsumed = 0

/** Begin recording ring samples off the bus. Idempotent. */
export function startStatistics(): void {
  stopStatistics()
  pendingProduced = 0
  pendingConsumed = 0
  unsubscribe = bus.subscribe((event) => {
    switch (event.type) {
      case 'resourceProduced':
        pendingProduced += event.amount
        break
      case 'resourceConsumed':
        pendingConsumed += event.amount
        break
      case 'tick': {
        // Everything the sample needs rides the event stream: population from the heartbeat,
        // produced/consumed from the accumulators. No live-state read at all.
        const sample: StatSample = {
          tick: event.tick,
          population: event.population,
          produced: pendingProduced,
          consumed: pendingConsumed,
        }
        useStatisticsRing.setState((s) => ({ samples: ringPush(s.samples, sample) }))
        pendingProduced = 0
        pendingConsumed = 0
        break
      }
      default:
        break
    }
  })
}

export function stopStatistics(): void {
  if (unsubscribe !== null) {
    unsubscribe()
    unsubscribe = null
  }
  pendingProduced = 0
  pendingConsumed = 0
}

/** Clear the ring for a fresh session (used on restart). */
export function resetStatistics(): void {
  pendingProduced = 0
  pendingConsumed = 0
  useStatisticsRing.setState({ samples: createRing<StatSample>(RING_CAPACITY) })
}
