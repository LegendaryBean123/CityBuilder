// Intent dispatch (§5.6): the write path from UI → sim. Components call
// `dispatchIntent`; it applies the intent immediately as a zero-`dt` tick (so
// taps/purchases feel instant), commits the next state, and publishes the
// resulting events. Time advancement is separate — the game loop runs the
// `dt = 1` production ticks. Splitting intents (dt = 0) from time (dt = 1) keeps
// UI responsive while the tick order and determinism live entirely in the sim.

import { simulate } from '../engine/simulate'
import type { Intent } from '../types/intents'
import { bus, tickSteps } from './runtime'
import { setGame, useGameStore } from './stores/gameStore'

export function dispatchIntent(intent: Intent): void {
  const { game } = useGameStore.getState()
  const { state, events } = simulate(game, [intent], 0, tickSteps)
  setGame(state)
  bus.emitAll(events)
}
