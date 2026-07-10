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
  }
  for (const step of steps) step(ctx)
  return { state: ctx.state, events }
}
