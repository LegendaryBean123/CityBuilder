import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { addResource, canAfford, spend } from './economy'
import type { CityState } from '../../types/state'

const city = (): CityState => ({
  map: { width: 1, height: 1, tiles: ['grass'] },
  resources: {
    wood: { amount: 50, cap: 100 },
    stone: { amount: 10, cap: 100 },
  },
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

describe('economy', () => {
  it('adds a resource up to its cap, wasting overflow', () => {
    const next = addResource(city(), 'wood', 70) // 50 + 70 = 120, capped at 100
    expect(next.resources.wood.amount).toBe(100)
  })

  it('does not go below zero', () => {
    const next = addResource(city(), 'wood', -999)
    expect(next.resources.wood.amount).toBe(0)
  })

  it('returns the SAME city ref when the amount is unchanged (structural sharing, D2)', () => {
    const c = { ...city(), resources: { wood: { amount: 100, cap: 100 } } }
    expect(addResource(c, 'wood', 50)).toBe(c) // already full → no-op → identity preserved
  })

  it('clones only the touched resource row', () => {
    const c = city()
    const next = addResource(c, 'wood', 5)
    expect(next).not.toBe(c)
    expect(next.resources.wood).not.toBe(c.resources.wood)
    expect(next.resources.stone).toBe(c.resources.stone) // untouched row keeps identity
  })

  it('answers affordability against balances', () => {
    expect(canAfford(city(), { wood: 50 })).toBe(true)
    expect(canAfford(city(), { wood: 51 })).toBe(false)
    expect(canAfford(city(), { wood: 10, stone: 10 })).toBe(true)
    expect(canAfford(city(), { gold: 1 })).toBe(false) // unheld resource
  })

  it('debits a multi-resource cost', () => {
    const next = spend(city(), { wood: 20, stone: 5 })
    expect(next.resources.wood.amount).toBe(30)
    expect(next.resources.stone.amount).toBe(5)
  })
})
