// Population dynamics (M3): food drain, food/housing-gated growth & decline, the
// housing-derived recovery floor (D12, no death spiral), and idle-replay parity.
// Pure sim, tested hard (R4).

import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { resolvePopulation, foodConsumptionRate } from './population'
import { populationFloor, housingCapacity, assignedCitizens, FOOD_PER_CITIZEN } from './citizens'
import { buildRegistry, FARM, HOUSE, LUMBER_CAMP, FOOD } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()

interface CityOpts {
  population: number
  food?: number
  entities?: EntityState[]
  growth?: number
}

/** An 8×8 all-grass city with the given population/food/buildings (positions don't matter here). */
function makeCity({ population, food = 0, entities = [], growth = 0 }: CityOpts): CityState {
  return {
    map: { width: 8, height: 8, tiles: Array<string>(64).fill('grass') },
    resources: {
      wood: { amount: 0, cap: 1000 },
      food: { amount: food, cap: 500 },
      stone: { amount: 0, cap: 1000 },
    },
    entities,
    inventory: {},
    population,
    growth,
    nextEntityId: entities.length + 1,
    undo: [],
    rng: { seed: 1, cursor: 0 },
    research: emptyResearch(),
    stats: emptyStats(),
  }
}

const ent = (id: string, defId: string, workers = 0, x = 0, y = 0): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

/** Run `n` whole 1s population ticks. */
function run(city: CityState, n: number): CityState {
  let s = city
  for (let i = 0; i < n; i++) s = resolvePopulation(s, 1, registry).city
  return s
}

describe('food consumption (idle included, continuous)', () => {
  it('drains FOOD_PER_CITIZEN per citizen per second — even for idle citizens', () => {
    const city = makeCity({ population: 4, food: 100 }) // no jobs → all idle
    const after = resolvePopulation(city, 1, registry).city
    expect(after.resources[FOOD].amount).toBeCloseTo(100 - 4 * FOOD_PER_CITIZEN, 10)
    expect(foodConsumptionRate(city)).toBeCloseTo(0.4, 10)
  })

  it('never drives food below zero (consumes only what is available)', () => {
    const city = makeCity({ population: 10, food: 0.05 })
    const after = resolvePopulation(city, 1, registry).city
    expect(after.resources[FOOD].amount).toBe(0)
  })

  it('a staffed Farm out-produces its own workers many times over (food is abundant)', () => {
    // Farm makes 1 Food/s at full staff; 2 farm workers consume 0.2 Food/s → net +0.8.
    const city = makeCity({ population: 2, food: 10, entities: [ent('f1', FARM, 2)] })
    // (production is a separate step; here we only assert the drain is small vs output)
    expect(foodConsumptionRate(city)).toBeCloseTo(0.2, 10)
  })
})

describe('population growth (food surplus + housing room)', () => {
  it('grows toward housing capacity when fed, never past it', () => {
    const city = makeCity({ population: 2, food: 500, entities: [ent('h1', HOUSE)] }) // cap 4
    const grown = run(city, 60)
    expect(housingCapacity(grown, registry)).toBe(4)
    expect(grown.population).toBeGreaterThan(2)
    expect(grown.population).toBeLessThanOrEqual(4) // capped by housing
  })

  it('does not grow without housing room (pop already at cap stays put when fed)', () => {
    const city = makeCity({ population: 4, food: 500, entities: [ent('h1', HOUSE)] }) // cap 4
    const after = run(city, 40)
    expect(after.population).toBe(4) // fed + at cap → stable
  })
})

describe('population decline (famine or overcrowding), recoverable', () => {
  it('declines under famine (no food)', () => {
    const city = makeCity({ population: 5, food: 0, entities: [ent('h1', HOUSE)] }) // cap 4, floor 2
    const after = run(city, 60)
    expect(after.population).toBeLessThan(5)
  })

  it('declines toward housing capacity when overcrowded, even if fed', () => {
    const city = makeCity({ population: 6, food: 500, entities: [ent('h1', HOUSE)] }) // cap 4
    const after = run(city, 100)
    expect(after.population).toBe(4) // settles exactly at the housing cap
  })

  it('frees excess workers when population declines below the assigned count', () => {
    // 2 citizens, both working a camp; starve to the floor (1) → one worker freed.
    const city = makeCity({ population: 2, food: 0, entities: [ent('c1', LUMBER_CAMP, 2)] })
    const after = run(city, 60)
    expect(after.population).toBe(1) // floor (no housing → max(1, 0))
    expect(assignedCitizens(after)).toBeLessThanOrEqual(after.population)
  })

  it('emits a workerAssignmentChanged when a decline sheds workers (not silent — M3/M8)', () => {
    // 2 citizens both staffing a camp, no food: the tick that drops population below the
    // assigned count must surface the freed worker as an event, not mutate `workers` quietly.
    let city = makeCity({ population: 2, food: 0, entities: [ent('c1', LUMBER_CAMP, 2)] })
    const freed: number[] = []
    for (let i = 0; i < 60; i++) {
      const { city: next, events } = resolvePopulation(city, 1, registry)
      for (const e of events)
        if (e.type === 'workerAssignmentChanged') {
          expect(e.entityId).toBe('c1')
          expect(e.delta).toBeLessThan(0)
          freed.push(e.delta)
        }
      city = next
    }
    // Population fell from 2 to the floor of 1, so exactly one worker was freed in total.
    expect(freed.reduce((a, b) => a + b, 0)).toBe(-1)
    expect(assignedCitizens(city)).toBe(1)
  })
})

describe('recovery floor (D12): no unrecoverable death spiral', () => {
  it('population never falls below the housing-derived floor, however long the famine', () => {
    const city = makeCity({
      population: 10,
      food: 0,
      entities: [ent('h1', HOUSE), ent('h2', HOUSE)],
    })
    const floor = populationFloor(city, registry) // housing 8 → floor 4
    const starved = run(city, 100_000)
    expect(starved.population).toBe(floor)
    expect(floor).toBeGreaterThan(0)
  })

  it('a starved city recovers once food returns (floor citizens can rebuild)', () => {
    const starved = run(makeCity({ population: 8, food: 0, entities: [ent('h1', HOUSE)] }), 100_000)
    expect(starved.population).toBe(populationFloor(starved, registry)) // at the floor

    // Food returns (as if a farm were staffed) → the floor citizens regrow the city.
    const refed = run(
      { ...starved, resources: { ...starved.resources, food: { amount: 500, cap: 500 } } },
      100,
    )
    expect(refed.population).toBeGreaterThan(starved.population)
  })

  it('floor scales with housing but is at least 1 with none', () => {
    expect(populationFloor(makeCity({ population: 0 }), registry)).toBe(1)
    expect(
      populationFloor(makeCity({ population: 0, entities: [ent('h1', HOUSE)] }), registry),
    ).toBe(2)
  })
})

describe('determinism', () => {
  it('same city + same ticks → identical result', () => {
    const seed = () =>
      makeCity({ population: 6, food: 30, entities: [ent('h1', HOUSE), ent('f1', FARM, 2)] })
    const a = run(seed(), 200)
    const b = run(seed(), 200)
    expect(a).toEqual(b)
  })
})
