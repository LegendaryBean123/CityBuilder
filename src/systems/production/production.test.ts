import { describe, it, expect } from 'vitest'
import { productionRates, resolveProduction } from './production'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import type { CityState } from '../../types/state'

const registry = buildRegistry()

const cityWithCamps = (n: number, woodCap = 1000): CityState => ({
  resources: { [WOOD]: { amount: 0, cap: woodCap } },
  entities: Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, defId: LUMBER_CAMP })),
  nextEntityId: n + 1,
  rng: { seed: 1, cursor: 0 },
})

describe('production', () => {
  it('a single Lumber Camp produces 1 Wood per second', () => {
    const { city, events } = resolveProduction(cityWithCamps(1), 1, registry)
    expect(city.resources[WOOD].amount).toBe(1)
    expect(events).toEqual([{ type: 'resourceProduced', resourceId: WOOD, amount: 1 }])
  })

  it('scales linearly with the number of producers', () => {
    const { city } = resolveProduction(cityWithCamps(3), 1, registry)
    expect(city.resources[WOOD].amount).toBe(3)
  })

  it('respects dt', () => {
    const { city } = resolveProduction(cityWithCamps(2), 5, registry)
    expect(city.resources[WOOD].amount).toBe(10) // 2 camps × 1/s × 5s
  })

  it('does not exceed storage cap (overflow wasted)', () => {
    const { city } = resolveProduction(cityWithCamps(1, 0), 1, registry)
    expect(city.resources[WOOD].amount).toBe(0) // cap 0 → nothing stored
  })

  it('reports derived rates without mutating state', () => {
    expect(productionRates(cityWithCamps(2), registry)).toEqual({ [WOOD]: 2 })
  })
})
