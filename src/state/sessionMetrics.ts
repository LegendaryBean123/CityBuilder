// Playtest instrumentation (M6, Checkpoint A) — a read-only event-bus subscriber
// (D7) that counts *behaviors*, not opinions, into an ephemeral store: how many
// buildings the player placed, how often they **rearranged** (moved) an existing
// one, removed, bought, and expanded. Rearranging is the headline signal — MVP
// success criterion 2 is "players voluntarily rearrange their city," and a move
// event is exactly that, observed rather than self-reported.
//
// It never touches game state (D7: subscribers observe, they don't mutate), is never
// saved (session-scoped), and its display is gated behind a `?playtest` flag so the
// default MVP stays clean. `startedAt` uses wall-clock — allowed here in `state/`,
// never in the sim.

import { create } from 'zustand'
import { bus } from './runtime'

export interface SessionMetricsState {
  readonly placements: number
  /** Moves of an already-placed building — the voluntary-rearrangement signal (criterion 2). */
  readonly rearrangements: number
  readonly removals: number
  readonly purchases: number
  readonly expansions: number
  /** Wall-clock ms when this session's metrics began (for an elapsed readout). */
  readonly startedAt: number
}

const zeroed = (startedAt: number): SessionMetricsState => ({
  placements: 0,
  rearrangements: 0,
  removals: 0,
  purchases: 0,
  expansions: 0,
  startedAt,
})

export const useSessionMetrics = create<SessionMetricsState>(() => zeroed(now()))

function now(): number {
  return typeof Date !== 'undefined' ? Date.now() : 0
}

let unsubscribe: (() => void) | null = null

/** Begin counting behavioral events off the bus. Idempotent. */
export function startSessionMetrics(): void {
  stopSessionMetrics()
  unsubscribe = bus.subscribe((event) => {
    switch (event.type) {
      case 'buildingPlaced':
        useSessionMetrics.setState((s) => ({ placements: s.placements + 1 }))
        break
      case 'buildingMoved':
        useSessionMetrics.setState((s) => ({ rearrangements: s.rearrangements + 1 }))
        break
      case 'buildingRemoved':
        useSessionMetrics.setState((s) => ({ removals: s.removals + 1 }))
        break
      case 'buildingBought':
        useSessionMetrics.setState((s) => ({ purchases: s.purchases + 1 }))
        break
      case 'landExpanded':
        useSessionMetrics.setState((s) => ({ expansions: s.expansions + 1 }))
        break
      default:
        break
    }
  })
}

export function stopSessionMetrics(): void {
  if (unsubscribe !== null) {
    unsubscribe()
    unsubscribe = null
  }
}

/** Reset counters for a fresh session (used on restart). */
export function resetSessionMetrics(): void {
  useSessionMetrics.setState(zeroed(now()))
}
