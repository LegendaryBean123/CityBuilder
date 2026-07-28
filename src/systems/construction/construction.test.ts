import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { buyBuilding } from './construction'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import type { CityState } from '../../types/state'

const registry = buildRegistry()
const cost = registry.getBuilding(LUMBER_CAMP).cost[WOOD]

const city = (wood: number): CityState => ({
  map: { width: 1, height: 1, tiles: ['grass'] },
  resources: { [WOOD]: { amount: wood, cap: 1000 } },
  entities: [],
  inventory: {},
  population: 0,
  growth: 0,
  nextEntityId: 1,
  undo: [],
  rng: { seed: 1, cursor: 0 },
  research: emptyResearch(),
  stats: emptyStats(),
})

describe('construction (buy → inventory, purchase ≠ placement)', () => {
  it('debits the cost and adds one copy to inventory when affordable', () => {
    const { city: next, defId } = buyBuilding(city(cost), LUMBER_CAMP, registry)
    expect(defId).toBe(LUMBER_CAMP)
    expect(next.resources[WOOD].amount).toBe(0)
    expect(next.inventory[LUMBER_CAMP]).toBe(1)
    expect(next.entities).toHaveLength(0) // nothing placed on the board yet
  })

  it('stacks repeated purchases in inventory', () => {
    const first = buyBuilding(city(cost * 2), LUMBER_CAMP, registry)
    const second = buyBuilding(first.city, LUMBER_CAMP, registry)
    expect(second.city.inventory[LUMBER_CAMP]).toBe(2)
  })

  it('rejects the purchase when unaffordable, leaving the city unchanged', () => {
    const c = city(cost - 1)
    const { city: next, defId } = buyBuilding(c, LUMBER_CAMP, registry)
    expect(defId).toBeNull()
    expect(next).toBe(c) // identity preserved on a no-op
  })

  it('rejects an unknown building id', () => {
    const { defId } = buyBuilding(city(9999), 'not_a_building', registry)
    expect(defId).toBeNull()
  })
})
