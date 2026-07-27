// The "what should I do next?" advisor (M4). These assert the bottleneck priority:
// the advisor names the single most useful next action, and following it walks the
// retention loop (staff → feed/house → buy the unlock → place → expand). Each case
// constructs the minimal state that makes one branch the top priority.

import { describe, it, expect } from 'vitest'
import { nextHint, type HintKind } from './advisor'
import { createInitialCity } from '../sim/pipeline'
import { createSpatialService } from '../../engine/spatial/spatialService'
import {
  buildRegistry,
  LUMBER_CAMP,
  FARM,
  HOUSE,
  QUARRY,
  SAWMILL,
  WOOD,
  FOOD,
  STONE,
  GRASS,
} from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()
const spatial = () => createSpatialService()

const entity = (id: string, defId: string, x: number, y: number, workers = 0): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

/** Base city with everything overridable; starts from a real generated 8×8 board. */
function makeCity(overrides: Partial<CityState>): CityState {
  return { ...createInitialCity(registry, 99), ...overrides }
}

/** Set a resource amount on a base ledger. */
function withResources(city: CityState, amounts: Record<string, number>): CityState {
  const resources = { ...city.resources }
  for (const [id, amount] of Object.entries(amounts)) {
    resources[id] = { amount, cap: resources[id]?.cap ?? 1000 }
  }
  return { ...city, resources }
}

const kindOf = (city: CityState): HintKind => nextHint(city, registry, spatial()).kind

describe('advisor — the next-action bottleneck hint (M4)', () => {
  it('cold start: nothing built or bought → gather then buy', () => {
    const city = makeCity({ entities: [], inventory: {}, population: 3 })
    expect(kindOf(city)).toBe('cold-start')
  })

  it('unplaced buildings in inventory → place them', () => {
    const city = makeCity({ entities: [], inventory: { [LUMBER_CAMP]: 2 }, population: 3 })
    expect(kindOf(city)).toBe('place-inventory')
  })

  it('idle citizens with open jobs → assign them', () => {
    const city = makeCity({
      entities: [entity('e1', LUMBER_CAMP, 4, 4, 0)],
      inventory: {},
      population: 3,
    })
    expect(kindOf(city)).toBe('assign-idle')
  })

  it('food trending down with a thin buffer and no idle worker → starving', () => {
    const city = withResources(
      makeCity({
        entities: [entity('e1', LUMBER_CAMP, 4, 4, 2)], // fully staffed → no idle worker
        inventory: {},
        population: 2,
      }),
      { [FOOD]: 0 },
    )
    expect(kindOf(city)).toBe('starving')
  })

  it('idle citizens but no jobs anywhere → build a producer', () => {
    const city = withResources(
      makeCity({
        entities: [entity('h1', HOUSE, 4, 4)], // housing, but zero job slots
        inventory: {},
        population: 3,
      }),
      { [FOOD]: 100 }, // healthy food buffer so starving doesn't preempt
    )
    expect(kindOf(city)).toBe('need-jobs')
  })

  it('population at housing cap with all citizens working → build a House', () => {
    const city = withResources(
      makeCity({
        entities: [
          entity('c1', LUMBER_CAMP, 1, 1, 2),
          entity('c2', LUMBER_CAMP, 2, 2, 2), // 4 job slots, all filled → idle 0
          entity('h1', HOUSE, 3, 3), // housing 4
        ],
        inventory: {},
        population: 4, // == housing, all assigned
      }),
      { [FOOD]: 100 },
    )
    expect(kindOf(city)).toBe('need-housing')
  })

  it('a freshly unlocked, affordable, unowned building → buy it', () => {
    const city = withResources(
      makeCity({
        entities: [entity('h1', HOUSE, 4, 4)],
        inventory: {},
        population: 0, // avoid idle/food/housing branches
      }),
      { [WOOD]: 1000 },
    )
    // Lumber Camp is unlocked, affordable, and not yet owned → the fresh-buy nudge.
    expect(kindOf(city)).toBe('buy-unlocked')
  })

  it('board full with every unlocked type already owned → expand the land', () => {
    // A full 5×1 board holding one of each *currently-unlockable* building. Pop < 8
    // keeps the Market locked, and with zero Planks/Tools the M7 Workshop and Town Hall
    // stay locked too — so nothing is "fresh" to buy and the only move is to expand.
    const tiles = [GRASS, GRASS, GRASS, GRASS, GRASS]
    const city = withResources(
      makeCity({
        map: { width: 5, height: 1, tiles },
        entities: [
          entity('l', LUMBER_CAMP, 0, 0),
          entity('f', FARM, 1, 0),
          entity('h', HOUSE, 2, 0),
          entity('q', QUARRY, 3, 0), // ≥3 buildings → Quarry unlocked & placed
          entity('s', SAWMILL, 4, 0), // ≥4 buildings → Sawmill (M7) unlocked & placed
        ],
        inventory: {},
        population: 0,
      }),
      { [WOOD]: 100000, [STONE]: 100000 },
    )
    expect(kindOf(city)).toBe('expand-land')
  })

  it('nothing affordable and low Wood → gather more Wood', () => {
    const city = withResources(
      makeCity({ entities: [entity('h1', HOUSE, 4, 4)], inventory: {}, population: 0 }),
      { [WOOD]: 0, [FOOD]: 0, [STONE]: 0 },
    )
    expect(kindOf(city)).toBe('gather-wood')
  })

  it('always returns a hint (never throws) for a healthy mid-game city', () => {
    const city = withResources(
      makeCity({
        entities: [entity('l', LUMBER_CAMP, 3, 3, 2), entity('h', HOUSE, 4, 4)],
        inventory: {},
        population: 2,
      }),
      { [WOOD]: 100, [FOOD]: 100 },
    )
    const hint = nextHint(city, registry, spatial())
    expect(typeof hint.text).toBe('string')
    expect(hint.text.length).toBeGreaterThan(0)
  })
})
