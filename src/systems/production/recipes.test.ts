// M7 — production chains: recipe execution, multi-input factories, and starvation, as
// executable assertions (R4). These drive the *same* `resolveProduction` the live loop
// and offline replay use, so a passing suite is proof the chains behave identically
// everywhere. The economy claims here — "a Sawmill turns 2 Wood into 1 Plank", "a
// Workshop needs both inputs", "modifiers scale inputs and outputs together" — are
// balance facts, so they're pinned as tests, not comments.

import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import {
  resolveProduction,
  entityProduction,
  entityConsumption,
  inputRates,
  productionRates,
  productionStatus,
  throughputFraction,
} from './production'
import { consumptionRates, netProductionRates } from '../economy/rates'
import { createSpatialService } from '../../engine/spatial/spatialService'
import {
  buildRegistry,
  LUMBER_CAMP,
  SAWMILL,
  WORKSHOP,
  WOOD,
  PLANKS,
  STONE,
  TOOLS,
  GRASS,
  FOREST,
} from '../../content'
import type { CityState, EntityState, ResourceLedger } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()

/** A ledger with every catalog resource at its cap-bounded starting amount (default 0). */
function ledger(amounts: Record<string, number> = {}): ResourceLedger {
  const l: Record<string, { amount: number; cap: number }> = {}
  for (const def of registry.allResources()) {
    l[def.id] = { amount: amounts[def.id] ?? 0, cap: def.baseCap }
  }
  return l
}

const entity = (id: string, defId: string, x: number, y: number, workers: number): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

interface CityOpts {
  readonly width?: number
  readonly height?: number
  readonly tiles?: string[]
  readonly entities: EntityState[]
  readonly amounts?: Record<string, number>
}

/** Build a city for a recipe test. Population is large so staffing/citizens never interfere. */
function makeCity({ width = 4, height = 1, tiles, entities, amounts }: CityOpts): CityState {
  return {
    map: { width, height, tiles: tiles ?? Array<string>(width * height).fill(GRASS) },
    resources: ledger(amounts),
    entities,
    inventory: {},
    population: 100,
    growth: 0,
    nextEntityId: entities.length + 1,
    undo: [],
    rng: { seed: 1, cursor: 0 },
    research: emptyResearch(),
    stats: emptyStats(),
  }
}

describe('recipe execution — single-input (Wood → Planks)', () => {
  it('a fully-staffed, fed Sawmill consumes 2 Wood and produces 1 Plank per second', () => {
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 2)], amounts: { [WOOD]: 100 } })
    const { city: next, events } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[WOOD].amount).toBe(98) // 100 − 2 consumed
    expect(next.resources[PLANKS].amount).toBe(1) // +1 produced
    // Both sides of the recipe are evented (M8): a resourceConsumed per input drawn and a
    // resourceProduced per output applied, so the stats backbone tracks consumption too.
    expect(events).toEqual([
      { type: 'resourceConsumed', resourceId: WOOD, amount: 2 },
      { type: 'resourceProduced', resourceId: PLANKS, amount: 1 },
    ])
  })

  it('respects dt (5s → 10 Wood consumed, 5 Planks made)', () => {
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 2)], amounts: { [WOOD]: 100 } })
    const { city: next } = resolveProduction(city, 5, registry, spatial)
    expect(next.resources[WOOD].amount).toBe(90)
    expect(next.resources[PLANKS].amount).toBe(5)
  })

  it('a Lumber Camp can feed a Sawmill within the same tick (deterministic entity order)', () => {
    // Camp placed before the Sawmill in the entities array → its Wood is available to the
    // Sawmill this very tick. 0 starting Wood, so this proves same-tick feeding, not stock.
    const city = makeCity({
      entities: [entity('camp', LUMBER_CAMP, 0, 0, 2), entity('saw', SAWMILL, 1, 0, 2)],
      amounts: { [WOOD]: 0 },
    })
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    // Camp +1 Wood, Sawmill needs 2 → only 1 available → runs at 50%: consumes 1 Wood,
    // makes 0.5 Planks, leaving 0 Wood. Inflow-limited, exactly as a chain should be.
    expect(next.resources[WOOD].amount).toBeCloseTo(0)
    expect(next.resources[PLANKS].amount).toBeCloseTo(0.5)
  })
})

describe('starvation — insufficient inputs halt production', () => {
  it('a Sawmill with no Wood produces nothing and consumes nothing', () => {
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 2)], amounts: { [WOOD]: 0 } })
    const { city: next, events } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[PLANKS].amount).toBe(0)
    expect(next.resources[WOOD].amount).toBe(0)
    expect(events).toEqual([])
  })

  it('partial input → partial (throttled) production, preserving the recipe ratio', () => {
    // 1 Wood available, recipe needs 2/s → runs at 50%: 1 Wood consumed, 0.5 Planks made.
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 2)], amounts: { [WOOD]: 1 } })
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[WOOD].amount).toBeCloseTo(0)
    expect(next.resources[PLANKS].amount).toBeCloseTo(0.5)
  })

  it('throughputFraction is the bottleneck ratio (0 when empty, <1 when scarce, 1 when stocked)', () => {
    const inputs = entityConsumption(
      entity('s', SAWMILL, 0, 0, 2),
      makeCity({ entities: [] }),
      registry,
      spatial,
    )
    expect(throughputFraction(inputs, ledger({ [WOOD]: 0 }), 1)).toBe(0)
    expect(throughputFraction(inputs, ledger({ [WOOD]: 1 }), 1)).toBeCloseTo(0.5)
    expect(throughputFraction(inputs, ledger({ [WOOD]: 100 }), 1)).toBe(1)
  })
})

describe('multi-input factory (Planks + Stone → Tools)', () => {
  it('runs only when BOTH inputs are present', () => {
    const city = makeCity({
      entities: [entity('w', WORKSHOP, 0, 0, 3)],
      amounts: { [PLANKS]: 100, [STONE]: 100 },
    })
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[PLANKS].amount).toBe(99) // −1
    expect(next.resources[STONE].amount).toBe(99) // −1
    expect(next.resources[TOOLS].amount).toBe(1) // +1
  })

  it('halts when EITHER input is missing, and does not consume the input it does have', () => {
    // Planks present, Stone absent → fully starved: no Tools, and the Planks are NOT
    // wasted (nothing is consumed when the recipe can't run at all).
    const city = makeCity({
      entities: [entity('w', WORKSHOP, 0, 0, 3)],
      amounts: { [PLANKS]: 100, [STONE]: 0 },
    })
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[TOOLS].amount).toBe(0)
    expect(next.resources[PLANKS].amount).toBe(100) // untouched — no partial waste
  })

  it('is throttled by its SCARCEST input (Stone limits, Planks abundant)', () => {
    // Stone at 0.5/s worth, Planks abundant → fraction 0.5: 0.5 Tools, 0.5 of each input.
    const city = makeCity({
      entities: [entity('w', WORKSHOP, 0, 0, 3)],
      amounts: { [PLANKS]: 100, [STONE]: 0.5 },
    })
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[TOOLS].amount).toBeCloseTo(0.5)
    expect(next.resources[STONE].amount).toBeCloseTo(0)
    expect(next.resources[PLANKS].amount).toBeCloseTo(99.5)
  })
})

describe('modifiers scale inputs and outputs together (recipe ratio invariant)', () => {
  it('staffing at 50% halves BOTH the Wood draw and the Plank output', () => {
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 1)], amounts: { [WOOD]: 100 } }) // 1/2 staffed
    const { city: next } = resolveProduction(city, 1, registry, spatial)
    expect(next.resources[WOOD].amount).toBeCloseTo(99) // 2 × 0.5 consumed
    expect(next.resources[PLANKS].amount).toBeCloseTo(0.5) // 1 × 0.5 produced
  })

  it('forest adjacency raises input and output by the same factor', () => {
    // Sawmill at (0,0) with one adjacent forest at (1,0) → +10% → 2.2 Wood in, 1.1 Planks out.
    const city = makeCity({
      width: 2,
      tiles: [GRASS, FOREST],
      entities: [entity('s', SAWMILL, 0, 0, 2)],
      amounts: { [WOOD]: 100 },
    })
    const inputs = entityConsumption(city.entities[0], city, registry, spatial)
    const outputs = entityProduction(city.entities[0], city, registry, spatial)
    expect(inputs[0].effective).toBeCloseTo(2.2)
    expect(outputs[0].effective).toBeCloseTo(1.1)
    // Ratio preserved: output/input === base ratio (1/2), regardless of the modifier.
    expect(outputs[0].effective / inputs[0].effective).toBeCloseTo(0.5)
  })
})

describe('derived rates fold in recipe draws (net-rate legibility)', () => {
  it('inputRates and consumptionRates include the Sawmill Wood draw', () => {
    const city = makeCity({ entities: [entity('s', SAWMILL, 0, 0, 2)], amounts: { [WOOD]: 100 } })
    expect(inputRates(city, registry, spatial)[WOOD]).toBeCloseTo(2)
    expect(consumptionRates(city, registry, spatial)[WOOD]).toBeCloseTo(2)
  })

  it('net Wood rate = Lumber Camp production − Sawmill consumption', () => {
    // 3 fully-staffed camps (+3 Wood/s) and one Sawmill (−2 Wood/s) → net +1 Wood/s.
    const city = makeCity({
      width: 5,
      entities: [
        entity('c1', LUMBER_CAMP, 0, 0, 2),
        entity('c2', LUMBER_CAMP, 1, 0, 2),
        entity('c3', LUMBER_CAMP, 2, 0, 2),
        entity('s', SAWMILL, 3, 0, 2),
      ],
      amounts: { [WOOD]: 100 },
    })
    const net = netProductionRates(city, registry, spatial)
    expect(net[WOOD]).toBeCloseTo(1) // 3 produced − 2 consumed
    expect(net[PLANKS]).toBeCloseTo(1) // sawmill output
    // productionRates stays *gross* output (unchanged contract): 3 Wood, 1 Planks.
    expect(productionRates(city, registry, spatial)[WOOD]).toBeCloseTo(3)
  })
})

describe('productionStatus — why a producer is (not) running', () => {
  const cityWith = (workers: number, wood: number): CityState =>
    makeCity({ entities: [entity('s', SAWMILL, 0, 0, workers)], amounts: { [WOOD]: wood } })

  it('reports producing when staffed and fed', () => {
    expect(
      productionStatus(cityWith(2, 100).entities[0], cityWith(2, 100), registry, spatial),
    ).toEqual({
      state: 'producing',
    })
  })

  it('reports unstaffed when a staffable producer has no workers', () => {
    const c = cityWith(0, 100)
    expect(productionStatus(c.entities[0], c, registry, spatial).state).toBe('unstaffed')
  })

  it('reports starved (naming the missing input) when an input is short', () => {
    const c = cityWith(2, 1) // needs 2 Wood/s, only 1 in stock
    const status = productionStatus(c.entities[0], c, registry, spatial)
    expect(status.state).toBe('starved')
    expect(status.limitingResourceId).toBe(WOOD)
  })

  it('reports inactive for a non-producer (a raw extractor is producing, not inactive)', () => {
    const c = makeCity({ entities: [entity('camp', LUMBER_CAMP, 0, 0, 2)] })
    expect(productionStatus(c.entities[0], c, registry, spatial).state).toBe('producing')
  })
})
