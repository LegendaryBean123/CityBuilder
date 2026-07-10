import { describe, it, expect } from 'vitest'
import { buyBuilding } from './construction'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import type { CityState } from '../../types/state'

const registry = buildRegistry()
const cost = registry.getBuilding(LUMBER_CAMP).cost[WOOD]

const city = (wood: number): CityState => ({
  resources: { [WOOD]: { amount: wood, cap: 1000 } },
  entities: [],
  nextEntityId: 1,
  rng: { seed: 1, cursor: 0 },
})

describe('construction (buy an auto-producer)', () => {
  it('debits the cost and creates one entity when affordable', () => {
    const { city: next, entity } = buyBuilding(city(cost), LUMBER_CAMP, registry)
    expect(entity).not.toBeNull()
    expect(next.resources[WOOD].amount).toBe(0)
    expect(next.entities).toHaveLength(1)
    expect(next.entities[0].defId).toBe(LUMBER_CAMP)
    expect(next.nextEntityId).toBe(2)
  })

  it('rejects the purchase when unaffordable, leaving the city unchanged', () => {
    const c = city(cost - 1)
    const { city: next, entity } = buyBuilding(c, LUMBER_CAMP, registry)
    expect(entity).toBeNull()
    expect(next).toBe(c) // identity preserved on a no-op
  })

  it('rejects an unknown building id', () => {
    const { entity } = buyBuilding(city(9999), 'not_a_building', registry)
    expect(entity).toBeNull()
  })

  it('assigns deterministic, counter-based entity ids (no randomness)', () => {
    const first = buyBuilding(city(cost * 2), LUMBER_CAMP, registry)
    const second = buyBuilding(first.city, LUMBER_CAMP, registry)
    expect(first.entity?.id).toBe('e1')
    expect(second.entity?.id).toBe('e2')
  })
})
