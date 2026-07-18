// Market radius aura (M4, D14) — the SECOND adjacency system. These assert it is a
// genuine modifier source that (a) applies by radius via the shared spatial query,
// (b) composes multiplicatively with terrain adjacency and staffing through the D4
// stack, and (c) stacks additively within its own type — exactly like adjacency.

import { describe, it, expect } from 'vitest'
import { marketModifiers, MARKET_MODIFIER_TYPE } from './market'
import { ADJACENCY_MODIFIER_TYPE } from './adjacency'
import { STAFFING_MODIFIER_TYPE } from '../citizens/staffing'
import { entityProduction } from '../production/production'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, MARKET, WOOD, FOREST, GRASS } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()

// A generous all-grass board so placement is unconstrained; tests set positions.
function grassCity(entities: EntityState[], width = 6, height = 6): CityState {
  return {
    map: { width, height, tiles: new Array<string>(width * height).fill(GRASS) },
    resources: { [WOOD]: { amount: 0, cap: 1000 } },
    entities,
    inventory: {},
    population: 10,
    growth: 0,
    nextEntityId: entities.length + 1,
    undo: [],
    rng: { seed: 1, cursor: 0 },
  }
}

const camp = (id: string, x: number, y: number, workers = 2): EntityState => ({
  id,
  defId: LUMBER_CAMP,
  position: { x, y },
  workers,
})
const market = (id: string, x: number, y: number): EntityState => ({
  id,
  defId: MARKET,
  position: { x, y },
  workers: 0,
})

describe('Market radius aura — the second adjacency system (D14)', () => {
  it('boosts a producer within radius via a type:market modifier (reusing the radius query)', () => {
    const spatial = createSpatialService()
    // Market at (1,1), camp two tiles away at (3,1): Chebyshev distance 2 ≤ radius 2.
    const c = grassCity([camp('e1', 3, 1), market('m1', 1, 1)])
    const mods = marketModifiers(c.entities[0], c, registry, spatial)
    expect(mods).toEqual([
      { type: MARKET_MODIFIER_TYPE, op: 'percent', value: 0.15, source: MARKET },
    ])
  })

  it('does NOT boost a producer outside the radius', () => {
    const spatial = createSpatialService()
    // Camp at (5,1) is Chebyshev distance 4 from the market — out of a radius-2 aura.
    const c = grassCity([camp('e1', 5, 1), market('m1', 1, 1)])
    expect(marketModifiers(c.entities[0], c, registry, spatial)).toEqual([])
  })

  it('a market never boosts itself', () => {
    const spatial = createSpatialService()
    const c = grassCity([market('m1', 1, 1)])
    expect(marketModifiers(c.entities[0], c, registry, spatial)).toEqual([])
  })

  it('two overlapping markets stack additively within the market type (D4)', () => {
    const spatial = createSpatialService()
    // Camp at (2,2) is within radius 2 of markets at (1,1) and (3,3).
    const c = grassCity([camp('e1', 2, 2), market('m1', 1, 1), market('m2', 3, 3)])
    const [output] = entityProduction(c.entities[0], c, registry, spatial)
    // base 1 × (1 + 0.15 + 0.15) market × staffing(1.0) = 1.30
    expect(output.effective).toBeCloseTo(1.3)
  })

  it('composes multiplicatively with terrain adjacency and staffing (two systems coexist)', () => {
    const spatial = createSpatialService()
    // A forest west of the camp (+10% adjacency), a market in range (+15%), half-staffed.
    const width = 6
    const tiles = new Array<string>(width * 6).fill(GRASS)
    tiles[2 * width + 1] = FOREST // (1,2) forest, west of the camp at (2,2)
    const c: CityState = {
      ...grassCity([camp('e1', 2, 2, 1), market('m1', 3, 3)]),
      map: { width, height: 6, tiles },
    }
    const [output] = entityProduction(c.entities[0], c, registry, spatial)
    const mods = output.modifiers
    // All three distinct modifier types are present and independent.
    expect(mods.some((m) => m.type === ADJACENCY_MODIFIER_TYPE)).toBe(true)
    expect(mods.some((m) => m.type === MARKET_MODIFIER_TYPE)).toBe(true)
    expect(mods.some((m) => m.type === STAFFING_MODIFIER_TYPE)).toBe(true)
    // base 1 × (1+0.10 adjacency) × (1+0.15 market) × (1/2 staffing) = 0.6325
    expect(output.effective).toBeCloseTo(1 * 1.1 * 1.15 * 0.5)
  })

  it('no markets on the board → no market modifiers (zero regression to M3 production)', () => {
    const spatial = createSpatialService()
    const c = grassCity([camp('e1', 2, 2)])
    expect(marketModifiers(c.entities[0], c, registry, spatial)).toEqual([])
    expect(entityProduction(c.entities[0], c, registry, spatial)[0].effective).toBe(1)
  })
})
