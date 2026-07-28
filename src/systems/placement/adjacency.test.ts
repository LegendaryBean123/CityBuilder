import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { adjacencyModifiers, ADJACENCY_MODIFIER_TYPE } from './adjacency'
import { entityProduction, resolveProduction } from '../production/production'
import { applyModifiers } from '../../engine/modifiers/modifierStack'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, WOOD, FOREST, GRASS } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()
// Fully staffed so these tests isolate *adjacency*, not staffing (workforce cap 2).
const camp: EntityState = { id: 'e1', defId: LUMBER_CAMP, position: { x: 1, y: 1 }, workers: 2 }

// A 3×3 board with the centre (1,1) surrounded on all four sides by forest, so a
// camp there sees 4 forests (+40%). `forests` toggles the four cross tiles.
const cityWith = (crossForests: boolean): CityState => {
  const cross = crossForests ? FOREST : GRASS
  return {
    map: {
      width: 3,
      height: 3,
      tiles: [GRASS, cross, GRASS, cross, GRASS, cross, GRASS, cross, GRASS],
    },
    resources: { [WOOD]: { amount: 0, cap: 1000 } },
    entities: [camp],
    inventory: {},
    population: 2,
    growth: 0,
    nextEntityId: 2,
    undo: [],
    rng: { seed: 1, cursor: 0 },
    research: emptyResearch(),
    stats: emptyStats(),
  }
}

describe('terrain adjacency — the first modifier source (D4)', () => {
  it('emits an adjacency modifier per forest, through the modifier stack', () => {
    const spatial = createSpatialService()
    const mods = adjacencyModifiers(camp, cityWith(true), registry, spatial)
    expect(mods).toEqual([
      { type: ADJACENCY_MODIFIER_TYPE, op: 'percent', value: 0.4, source: FOREST }, // 4 × 0.1
    ])
    // The effective rate is exactly what the stack produces — no special-case math.
    expect(applyModifiers(1, mods)).toBeCloseTo(1.4)
  })

  it('a Lumber Camp next to forest produces MORE than base', () => {
    const spatial = createSpatialService()
    const [output] = entityProduction(camp, cityWith(true), registry, spatial)
    expect(output.base).toBe(1)
    expect(output.effective).toBeCloseTo(1.4) // +40% from 4 adjacent forests
  })

  it('no adjacency → no bonus (effective === base)', () => {
    const spatial = createSpatialService()
    const [output] = entityProduction(camp, cityWith(false), registry, spatial)
    expect(adjacencyModifiers(camp, cityWith(false), registry, spatial)).toEqual([])
    expect(output.effective).toBe(1)
  })

  it('production applies the adjacency-boosted rate to the ledger', () => {
    const spatial = createSpatialService()
    const boosted = resolveProduction(cityWith(true), 1, registry, spatial).city
    const plain = resolveProduction(cityWith(false), 1, registry, spatial).city
    expect(boosted.resources[WOOD].amount).toBeCloseTo(1.4)
    expect(plain.resources[WOOD].amount).toBe(1)
  })

  it('removing the forest removes the bonus (the bonus is contingent on terrain)', () => {
    const spatial = createSpatialService()
    // Same camp, same position — only the terrain differs. With forest: +40%.
    // Replace forest with grass ("remove the forest") and the bonus is gone.
    const withForest = entityProduction(camp, cityWith(true), registry, spatial)[0].effective
    const withoutForest = entityProduction(camp, cityWith(false), registry, spatial)[0].effective
    expect(withForest).toBeCloseTo(1.4)
    expect(withoutForest).toBe(1)
  })
})
