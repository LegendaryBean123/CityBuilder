// Staffing (M3): assign/unassign rules, the pool invariants, and linear-to-cap
// production scaling (P1) through the modifier stack. Pure sim, tested hard (R4).

import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { assignWorker, unassignWorker, assignedCitizens, idleCitizens } from './citizens'
import { staffingModifiers, STAFFING_MODIFIER_TYPE } from './staffing'
import { entityProduction, resolveProduction } from '../production/production'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, FOREST, WOOD } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()

/** A camp with `workers` on plain grass; city population defaults generously. */
const cityWith = (workers: number, population = 5): CityState => {
  const camp: EntityState = { id: 'e1', defId: LUMBER_CAMP, position: { x: 0, y: 0 }, workers }
  return {
    map: { width: 3, height: 1, tiles: ['grass', 'grass', 'grass'] },
    resources: { [WOOD]: { amount: 0, cap: 1000 } },
    entities: [camp],
    inventory: {},
    population,
    growth: 0,
    research: emptyResearch(),
    stats: emptyStats(),
    nextEntityId: 2,
    undo: [],
    rng: { seed: 1, cursor: 0 },
  }
}

describe('staffing assignment', () => {
  it('assigns an idle citizen to an open slot', () => {
    const { city, ok } = assignWorker(cityWith(0), 'e1', registry)
    expect(ok).toBe(true)
    expect(city.entities[0].workers).toBe(1)
    expect(assignedCitizens(city)).toBe(1)
    expect(idleCitizens(city)).toBe(4) // 5 population − 1 assigned
  })

  it('unassigns a worker back to the idle pool', () => {
    const { city, ok } = unassignWorker(cityWith(2), 'e1')
    expect(ok).toBe(true)
    expect(city.entities[0].workers).toBe(1)
  })

  it('prevents over-assignment beyond the workforce capacity (2)', () => {
    const { city, ok } = assignWorker(cityWith(2), 'e1', registry) // already full
    expect(ok).toBe(false)
    expect(city.entities[0].workers).toBe(2)
  })

  it('prevents assigning a citizen who does not exist (no idle citizens)', () => {
    // population 1, one already assigned → 0 idle. Cannot assign a second.
    const { city, ok } = assignWorker(cityWith(1, 1), 'e1', registry)
    expect(ok).toBe(false)
    expect(city.entities[0].workers).toBe(1)
    expect(idleCitizens(city)).toBe(0)
  })

  it('rejects assigning to a nonexistent building (city unchanged)', () => {
    const before = cityWith(0)
    const { city, ok } = assignWorker(before, 'nope', registry)
    expect(ok).toBe(false)
    expect(city).toBe(before) // identity preserved (structural sharing)
  })

  it('unassign is a no-op when the building has no workers', () => {
    const before = cityWith(0)
    const { city, ok } = unassignWorker(before, 'e1')
    expect(ok).toBe(false)
    expect(city).toBe(before)
  })
})

describe('linear production scaling (P1): output ∝ workers / capacity', () => {
  const rateAt = (workers: number): number =>
    resolveProduction(cityWith(workers), 1, registry, spatial).city.resources[WOOD].amount

  it('0 workers → 0% (unstaffed produces nothing)', () => {
    expect(rateAt(0)).toBe(0)
  })

  it('1 of 2 workers → 50% of the 1 Wood/s base rate', () => {
    expect(rateAt(1)).toBeCloseTo(0.5, 10)
  })

  it('2 of 2 workers → 100% (rated output)', () => {
    expect(rateAt(2)).toBeCloseTo(1, 10)
  })

  it('emits exactly one staffing modifier, value = workers/cap − 1', () => {
    const mods = staffingModifiers(cityWith(1).entities[0], registry)
    expect(mods).toEqual([
      { type: STAFFING_MODIFIER_TYPE, op: 'percent', value: -0.5, source: STAFFING_MODIFIER_TYPE },
    ])
  })
})

describe('staffing composes with adjacency across modifier types (D4)', () => {
  it('half-staffed camp beside one forest = base × (1 + 0.1) × 0.5', () => {
    // (0,0) camp with forest at (1,0): +10% adjacency, half staffing.
    const camp: EntityState = { id: 'e1', defId: LUMBER_CAMP, position: { x: 0, y: 0 }, workers: 1 }
    const city: CityState = {
      map: { width: 2, height: 1, tiles: ['grass', FOREST] },
      resources: { [WOOD]: { amount: 0, cap: 1000 } },
      entities: [camp],
      inventory: {},
      population: 3,
      growth: 0,
      nextEntityId: 2,
      undo: [],
      rng: { seed: 1, cursor: 0 },
      research: emptyResearch(),
      stats: emptyStats(),
    }
    const [wood] = entityProduction(camp, city, registry, spatial)
    expect(wood.effective).toBeCloseTo(1 * 1.1 * 0.5, 10) // 0.55
  })
})
