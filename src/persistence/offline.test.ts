import { describe, it, expect } from 'vitest'
import { computeOffline, OFFLINE_CAP_SECONDS } from './offline'
import { createInitialState, createTickSteps } from '../systems/sim/pipeline'
import { simulate } from '../engine/simulate'
import { createSpatialService } from '../engine/spatial/spatialService'
import { buildRegistry, FOOD, HOUSE, LUMBER_CAMP, MARKET, WOOD } from '../content'
import { plainGrassTile, staffFully } from '../test/board'
import type { GameState } from '../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

/** A state with exactly one placed, fully-staffed Lumber Camp (1 Wood/s) and 0 wood. */
function stateWithOneCamp(): GameState {
  let s = createInitialState(registry, 1)
  s = simulate(
    s,
    Array.from({ length: 25 }, () => ({ type: 'tap' as const })),
    0,
    steps,
  ).state
  s = simulate(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }], 0, steps).state
  const { x, y } = plainGrassTile(s.world.city.map)
  s = simulate(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x, y }], 0, steps).state
  // Staff it (M3): an unstaffed camp produces nothing. Founder pop covers 2 slots.
  s = simulate(s, staffFully(s.world.city.entities[0].id), 0, steps).state
  return s // wood back to 0 after the purchase; camp placed on plain grass, staffed
}

describe('offline replay (§7.4)', () => {
  it('replays elapsed real time as ticks of the same sim step', () => {
    const { state, summary } = computeOffline(stateWithOneCamp(), 5_000, steps, registry) // 5s → 5 ticks
    expect(summary.ticks).toBe(5)
    expect(summary.awaySeconds).toBe(5)
    expect(summary.capped).toBe(false)
    expect(summary.gained[WOOD]).toBe(5)
    expect(state.world.city.resources[WOOD].amount).toBe(5)
  })

  it('caps very long absences (P4 ~4h) but still reports true time away', () => {
    const elapsedMs = (OFFLINE_CAP_SECONDS + 10_000) * 1000
    const { summary } = computeOffline(stateWithOneCamp(), elapsedMs, steps, registry)
    expect(summary.ticks).toBe(OFFLINE_CAP_SECONDS)
    expect(summary.capped).toBe(true)
    // Away-time is the *real* elapsed, not the capped replay length.
    expect(summary.awaySeconds).toBe(OFFLINE_CAP_SECONDS + 10_000)
  })

  it('does nothing for a sub-tick or negative elapsed', () => {
    expect(computeOffline(stateWithOneCamp(), 500, steps, registry).summary.ticks).toBe(0)
    expect(computeOffline(stateWithOneCamp(), -1000, steps, registry).summary.ticks).toBe(0)
  })

  it('offline replay matches playing the same ticks live (no separate math)', () => {
    const start = stateWithOneCamp()
    const offline = computeOffline(start, 30_000, steps, registry).state // 30 ticks offline

    let live = start
    for (let i = 0; i < 30; i++) live = simulate(live, [], 1, steps).state

    expect(offline.world.city.resources[WOOD].amount).toBe(live.world.city.resources[WOOD].amount)
  })

  it('food drain + population dynamics replay identically offline vs live (M3)', () => {
    // A city with citizens but no food → population declines during the away time.
    // Offline replay must reach the exact same population/food as playing it live.
    const start = stateWithOneCamp()
    const offline = computeOffline(start, 120_000, steps, registry) // 120 ticks

    let live = start
    for (let i = 0; i < 120; i++) live = simulate(live, [], 1, steps).state

    expect(offline.state.world.city.population).toBe(live.world.city.population)
    expect(offline.state.world.city.resources[WOOD].amount).toBe(
      live.world.city.resources[WOOD].amount,
    )
    // The summary reports the net population change while away (a death, here).
    expect(offline.summary.populationDelta).toBe(
      live.world.city.population - start.world.city.population,
    )
  })

  it('summary reports buildings unlocked while away (population crossed the Market gate)', () => {
    // Two Houses (housing cap 8) give growth room; a full larder keeps the city fed;
    // population parked at 7 — one below the pop-8 Market gate. The Houses are placed
    // directly (unlock/population reads don't require the placement pipeline).
    const base = createInitialState(registry, 1)
    const city = base.world.city
    const start: GameState = {
      ...base,
      world: {
        city: {
          ...city,
          entities: [
            { id: 'h1', defId: HOUSE, position: { x: 0, y: 0 }, workers: 0 },
            { id: 'h2', defId: HOUSE, position: { x: 1, y: 0 }, workers: 0 },
          ],
          population: 7,
          resources: { ...city.resources, [FOOD]: { amount: 10_000, cap: 1_000_000 } },
        },
      },
    }
    // Long enough for one fed, in-housing-room birth (GROWTH_SECONDS=15) → population 8.
    const { state, summary } = computeOffline(start, 30_000, steps, registry)

    expect(state.world.city.population).toBe(8)
    expect(summary.populationDelta).toBe(1)
    // Market crossed its data-driven gate during the replay → a "notable milestone".
    expect(summary.unlockedDefIds).toContain(MARKET)
  })

  it('summary lists no unlocks when nothing crossed a gate while away', () => {
    const { summary } = computeOffline(stateWithOneCamp(), 30_000, steps, registry)
    expect(summary.unlockedDefIds).toEqual([])
  })
})
