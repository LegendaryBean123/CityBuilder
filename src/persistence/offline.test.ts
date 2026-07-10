import { describe, it, expect } from 'vitest'
import { computeOffline, OFFLINE_CAP_SECONDS } from './offline'
import { createInitialState, createTickSteps } from '../systems/sim/pipeline'
import { simulate } from '../engine/simulate'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../content'
import type { GameState } from '../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry)

/** A state with exactly one Lumber Camp (1 Wood/s) and 0 wood. */
function stateWithOneCamp(): GameState {
  let s = createInitialState(registry, 1)
  s = simulate(
    s,
    Array.from({ length: 25 }, () => ({ type: 'tap' as const })),
    0,
    steps,
  ).state
  s = simulate(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }], 0, steps).state
  return s // wood back to 0 after the purchase
}

describe('offline replay (§7.4)', () => {
  it('replays elapsed real time as ticks of the same sim step', () => {
    const { state, summary } = computeOffline(stateWithOneCamp(), 5_000, steps) // 5s → 5 ticks
    expect(summary.ticks).toBe(5)
    expect(summary.capped).toBe(false)
    expect(summary.gained[WOOD]).toBe(5)
    expect(state.world.city.resources[WOOD].amount).toBe(5)
  })

  it('caps very long absences (P4 ~4h)', () => {
    const elapsedMs = (OFFLINE_CAP_SECONDS + 10_000) * 1000
    const { summary } = computeOffline(stateWithOneCamp(), elapsedMs, steps)
    expect(summary.ticks).toBe(OFFLINE_CAP_SECONDS)
    expect(summary.capped).toBe(true)
  })

  it('does nothing for a sub-tick or negative elapsed', () => {
    expect(computeOffline(stateWithOneCamp(), 500, steps).summary.ticks).toBe(0)
    expect(computeOffline(stateWithOneCamp(), -1000, steps).summary.ticks).toBe(0)
  })

  it('offline replay matches playing the same ticks live (no separate math)', () => {
    const start = stateWithOneCamp()
    const offline = computeOffline(start, 30_000, steps).state // 30 ticks offline

    let live = start
    for (let i = 0; i < 30; i++) live = simulate(live, [], 1, steps).state

    expect(offline.world.city.resources[WOOD].amount).toBe(live.world.city.resources[WOOD].amount)
  })
})
