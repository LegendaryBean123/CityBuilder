// The tech modifier source (M9): a modifier node must reshape production purely through the D4
// stack. These assert the source emits the right `type:'tech'` contributions and — end to end
// through `entityProduction` — that a researched node changes the effective rate, composing
// multiplicatively with staffing and additively among tech bonuses (D4).

import { describe, it, expect } from 'vitest'
import {
  buildRegistry,
  WOOD,
  FOOD,
  STONE,
  PLANKS,
  TOOLS,
  RESEARCH,
  LUMBER_CAMP,
  SAWMILL,
  WORKSHOP,
  HOUSE,
  IMPROVED_TOOLS,
  MECHANIZATION,
  CRAFTSMANSHIP,
} from '../../content'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { entityProduction } from '../production/production'
import { emptyStats } from '../stats'
import { techModifiers, TECH_MODIFIER_TYPE } from './techModifiers'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()

/** An all-grass city (no terrain adjacency to interfere) with the given entities + unlocked tech. */
function makeCity(entities: EntityState[], unlocked: string[]): CityState {
  const ledger = Object.fromEntries(
    [WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH].map((id) => [id, { amount: 100, cap: 1000 }]),
  )
  return {
    map: { width: 3, height: 1, tiles: ['grass', 'grass', 'grass'] },
    resources: ledger,
    entities,
    inventory: {},
    population: 10,
    growth: 0,
    nextEntityId: entities.length + 1,
    undo: [],
    rng: { seed: 1, cursor: 0 },
    research: { unlocked },
    stats: emptyStats(),
  }
}

const entity = (defId: string, workers: number): EntityState => ({
  id: 'e1',
  defId,
  position: { x: 0, y: 0 },
  workers,
})

/** Effective per-second output of `resourceId` from the single entity, through the full stack. */
function effectiveOutput(city: CityState, resourceId: string): number {
  const e = city.entities[0]
  const out = entityProduction(e, city, registry, spatial).find((o) => o.resourceId === resourceId)
  return out?.effective ?? 0
}

describe('techModifiers source', () => {
  it('emits nothing when no tech is unlocked', () => {
    const city = makeCity([entity(LUMBER_CAMP, 2)], [])
    expect(techModifiers(city.entities[0], city, registry)).toEqual([])
  })

  it('emits a tech-typed percent for a producer whose output the node targets', () => {
    const city = makeCity([entity(LUMBER_CAMP, 2)], [CRAFTSMANSHIP]) // +25% Wood
    expect(techModifiers(city.entities[0], city, registry)).toEqual([
      { type: TECH_MODIFIER_TYPE, op: 'percent', value: 0.25, source: CRAFTSMANSHIP },
    ])
  })

  it('does not affect a producer whose output the node does not target', () => {
    // Craftsmanship targets Wood/Food/Stone; a Sawmill outputs Planks → untouched.
    const city = makeCity([entity(SAWMILL, 2)], [CRAFTSMANSHIP])
    expect(techModifiers(city.entities[0], city, registry)).toEqual([])
  })

  it('emits nothing for a non-producer (a House has no output to boost)', () => {
    const city = makeCity([entity(HOUSE, 0)], [CRAFTSMANSHIP, MECHANIZATION])
    expect(techModifiers(city.entities[0], city, registry)).toEqual([])
  })
})

describe('end-to-end: a researched node changes the effective rate', () => {
  it('Craftsmanship boosts a fully-staffed Lumber Camp by +25%', () => {
    const before = effectiveOutput(makeCity([entity(LUMBER_CAMP, 2)], []), WOOD)
    const after = effectiveOutput(makeCity([entity(LUMBER_CAMP, 2)], [CRAFTSMANSHIP]), WOOD)
    expect(before).toBeCloseTo(1, 6) // base 1 × full staffing
    expect(after).toBeCloseTo(1.25, 6) // × (1 + 0.25 tech)
  })

  it('Mechanization boosts a Sawmill (Planks) and a Workshop (Tools)', () => {
    expect(effectiveOutput(makeCity([entity(SAWMILL, 2)], [MECHANIZATION]), PLANKS)).toBeCloseTo(
      1.3,
      6,
    )
    expect(effectiveOutput(makeCity([entity(WORKSHOP, 3)], [MECHANIZATION]), TOOLS)).toBeCloseTo(
      1.3,
      6,
    )
  })

  it('tech bonuses to the same output sum additively within the tech type (D4)', () => {
    // Improved Toolmaking (+15% Tools) + Mechanization (+30% Tools) → +45% on a Workshop.
    const city = makeCity([entity(WORKSHOP, 3)], [IMPROVED_TOOLS, MECHANIZATION])
    expect(effectiveOutput(city, TOOLS)).toBeCloseTo(1.45, 6)
  })

  it('composes multiplicatively with staffing (a half-staffed camp)', () => {
    // base 1 × (1 worker / 2 cap = 0.5) × (1 + 0.25 tech) = 0.625.
    const city = makeCity([entity(LUMBER_CAMP, 1)], [CRAFTSMANSHIP])
    expect(effectiveOutput(city, WOOD)).toBeCloseTo(0.625, 6)
  })
})
