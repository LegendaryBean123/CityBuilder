import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { productionRates, resolveProduction } from './production'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import { createSpatialService } from '../../engine/spatial/spatialService'
import type { CityState } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()

// An all-grass strip so camps run at base rate (no forest adjacency): camp i sits
// at (i, 0). Camps are fully staffed (workforce cap 2) so these tests isolate base
// production; staffing scaling has its own suite. Tests here assert base production.
const cityWithCamps = (n: number, woodCap = 1000): CityState => ({
  map: { width: 8, height: 1, tiles: Array<string>(8).fill('grass') },
  resources: { [WOOD]: { amount: 0, cap: woodCap } },
  entities: Array.from({ length: n }, (_, i) => ({
    id: `e${i + 1}`,
    defId: LUMBER_CAMP,
    position: { x: i, y: 0 },
    workers: 2,
  })),
  inventory: {},
  population: n * 2,
  growth: 0,
  nextEntityId: n + 1,
  undo: [],
  rng: { seed: 1, cursor: 0 },
  research: emptyResearch(),
  stats: emptyStats(),
})

describe('production', () => {
  it('a single Lumber Camp produces 1 Wood per second at base rate', () => {
    const { city, events } = resolveProduction(cityWithCamps(1), 1, registry, spatial)
    expect(city.resources[WOOD].amount).toBe(1)
    expect(events).toEqual([{ type: 'resourceProduced', resourceId: WOOD, amount: 1 }])
  })

  it('scales linearly with the number of producers', () => {
    const { city } = resolveProduction(cityWithCamps(3), 1, registry, spatial)
    expect(city.resources[WOOD].amount).toBe(3)
  })

  it('respects dt', () => {
    const { city } = resolveProduction(cityWithCamps(2), 5, registry, spatial)
    expect(city.resources[WOOD].amount).toBe(10) // 2 camps × 1/s × 5s
  })

  it('does not exceed storage cap (overflow wasted)', () => {
    const { city } = resolveProduction(cityWithCamps(1, 0), 1, registry, spatial)
    expect(city.resources[WOOD].amount).toBe(0) // cap 0 → nothing stored
  })

  it('reports derived rates without mutating state', () => {
    expect(productionRates(cityWithCamps(2), registry, spatial)).toEqual({ [WOOD]: 2 })
  })
})
