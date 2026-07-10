// The real-time driver (§7.2): bridges wall-clock time to the deterministic sim.
// This lives in `state/` precisely because it reads `Date.now()` — which the sim
// (engine/systems) must never do. It converts elapsed real time into whole 1s
// ticks and runs the same `simulate()` step the tests and offline replay use.
//
// A short polling interval + an accumulator keeps the cadence robust against
// timer drift; a per-pump burst cap bounds foreground catch-up (long background
// gaps are handled by offline replay on the next load, not here).

import { simulate } from '../engine/simulate'
import { bus, tickSteps } from './runtime'
import { setGame, useGameStore } from './stores/gameStore'

const TICK_MS = 1000
const POLL_MS = 250
// Bound a single pump so a hitch can't stall the UI with a huge burst; genuine
// long absences are replayed by offline catch-up on load, not here.
const MAX_TICKS_PER_PUMP = 60

let handle: ReturnType<typeof setInterval> | null = null
let lastWall = 0

/** Run exactly one 1-second production tick and publish its events. */
function tickOnce(): void {
  const { game } = useGameStore.getState()
  const { state, events } = simulate(game, [], 1, tickSteps)
  setGame(state)
  bus.emitAll(events)
}

function pump(): void {
  const now = Date.now()
  let ticks = Math.floor((now - lastWall) / TICK_MS)
  if (ticks <= 0) return
  ticks = Math.min(ticks, MAX_TICKS_PER_PUMP)
  lastWall += ticks * TICK_MS // consume only whole ticks; keep the remainder
  for (let i = 0; i < ticks; i++) tickOnce()
}

export function startGameLoop(): void {
  if (handle !== null) return // idempotent (guards React StrictMode double-invoke)
  lastWall = Date.now()
  handle = setInterval(pump, POLL_MS)
}

export function stopGameLoop(): void {
  if (handle === null) return
  clearInterval(handle)
  handle = null
}
