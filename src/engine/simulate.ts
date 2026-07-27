// The pure tick step (§7.1): nextState = simulate(state, intents, dt).
//
// This is *generic substrate* — it contains NO game rules. It runs an ordered
// pipeline of tick steps and collects emitted events. The game-specific steps
// (apply intents, resolve production) are provided by the `systems/` layer and
// passed in, so the dependency arrow stays downward-only: systems → engine,
// never engine → systems. Same (state, intents, dt, steps) always yields the
// same result — the property that makes offline catch-up trustworthy (§7.4) and
// the determinism replay test (R7) possible.
//
// Steps mutate `ctx.state` by assigning a new immutable value (structural
// sharing preserves the identity of unchanged branches — D2). Events are pushed
// as plain data; the bus delivers them later, outside this pure function.

import type { Intent } from '../types/intents'
import type { SimEvent } from '../types/events'

export interface TickContext<S> {
  readonly dt: number
  readonly intents: readonly Intent[]
  /** The evolving state; a step replaces it with its next immutable version. */
  state: S
  /** Record a domain event for post-tick delivery. */
  emit(event: SimEvent): void
  /**
   * The events emitted so far *this tick*, read-only — the dual of `emit`. A late step can
   * observe what earlier steps produced without the events leaving the pure function (TDD
   * §7.1 makes the final tick step an event observer — "emit events for the stats backbone").
   * This is a live view of the same array `emit` appends to, so read it after the emitters
   * have run. Read-only by contract: an observer step must not mutate it or the sim (D7).
   */
  readonly events: readonly SimEvent[]
}

export type TickStep<S> = (ctx: TickContext<S>) => void

export interface TickResult<S> {
  readonly state: S
  readonly events: readonly SimEvent[]
}

export function simulate<S>(
  state: S,
  intents: readonly Intent[],
  dt: number,
  steps: readonly TickStep<S>[],
): TickResult<S> {
  const events: SimEvent[] = []
  const ctx: TickContext<S> = {
    dt,
    intents,
    state,
    emit: (event) => events.push(event),
    // A live read-only view of `events`; an observer step (stats) reads the tick's emissions
    // after the emitters have run. Same array, so no copy per tick.
    events,
  }
  for (const step of steps) step(ctx)
  return { state: ctx.state, events }
}
