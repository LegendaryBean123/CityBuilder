// Zoning — building-to-building adjacency (M10, D27). These assert it is a genuine modifier
// source like terrain adjacency and the market aura: signed, data-driven, gate-aware, and
// composing through the D4 stack rather than special-cased anywhere.
//
// The gate behaviour is the load-bearing part: a zoning rule must contribute *nothing* before its
// era and *everything* after, with no other state changing — that is the mechanism behind M10's
// "your layout is suddenly worth re-solving" beat, so it is pinned as a test rather than a claim.

import { describe, it, expect } from 'vitest'
import { makeCity } from '../../test/city'
import { zoningModifiers, ZONING_MODIFIER_TYPE } from './zoning'
import { entityConsumption, entityProduction } from '../production/production'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { applyModifiers } from '../../engine/modifiers/modifierStack'
import {
  buildRegistry,
  HOUSE,
  LUMBER_CAMP,
  SAWMILL,
  PLANKS,
  WOOD,
  STONE,
  SETTLEMENT,
  VILLAGE,
  TOWN,
} from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()

const at = (id: string, defId: string, x: number, y: number, workers = 2): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

/** A 5×1 all-grass strip (no terrain adjacency to interfere) in the given era. */
function strip(entities: EntityState[], era: string): CityState {
  return makeCity({
    map: { width: 5, height: 1, tiles: Array<string>(5).fill('grass') },
    resources: {
      [WOOD]: { amount: 1000, cap: 10_000 },
      [STONE]: { amount: 1000, cap: 10_000 },
      [PLANKS]: { amount: 1000, cap: 10_000 },
    },
    entities,
    population: 50,
    era: { currentId: era },
  })
}

/** The Sawmill's shipped rules, read from content so the test never re-states the tuning. */
const sawmillRules = registry.getBuilding(SAWMILL).neighborBonuses!
const supplyPct = sawmillRules.find((r) => r.defId === LUMBER_CAMP)!.percentPerNeighbor
const nuisancePct = sawmillRules.find((r) => r.defId === HOUSE)!.percentPerNeighbor

describe('the rule gate (an era switches a whole family of rules on)', () => {
  const neighbours = [at('mill', SAWMILL, 1, 0), at('house', HOUSE, 0, 0, 0)]

  it('contributes nothing before the gating era, however things are arranged', () => {
    for (const era of [SETTLEMENT, VILLAGE]) {
      const city = strip(neighbours, era)
      expect(zoningModifiers(city.entities[0], city, registry, spatial)).toEqual([])
    }
  })

  it('contributes from the gating era onward, with no other state changing', () => {
    const before = strip(neighbours, VILLAGE)
    const after = strip(neighbours, TOWN)
    // Identical boards, identical buildings, identical staffing — only the era differs.
    expect(after.entities).toEqual(before.entities)
    expect(zoningModifiers(after.entities[0], after, registry, spatial)).toEqual([
      { type: ZONING_MODIFIER_TYPE, op: 'percent', value: nuisancePct, source: HOUSE },
    ])
  })
})

describe('signed neighbour rules', () => {
  it('penalises a nuisance neighbour and scales with how many are adjacent', () => {
    const one = strip([at('mill', SAWMILL, 1, 0), at('h1', HOUSE, 0, 0, 0)], TOWN)
    const two = strip(
      [at('mill', SAWMILL, 1, 0), at('h1', HOUSE, 0, 0, 0), at('h2', HOUSE, 2, 0, 0)],
      TOWN,
    )
    expect(zoningModifiers(one.entities[0], one, registry, spatial)[0].value).toBeCloseTo(
      nuisancePct,
      10,
    )
    expect(zoningModifiers(two.entities[0], two, registry, spatial)[0].value).toBeCloseTo(
      nuisancePct * 2,
      10,
    )
  })

  it('rewards a supplier neighbour', () => {
    const city = strip([at('mill', SAWMILL, 1, 0), at('camp', LUMBER_CAMP, 0, 0)], TOWN)
    expect(zoningModifiers(city.entities[0], city, registry, spatial)).toEqual([
      { type: ZONING_MODIFIER_TYPE, op: 'percent', value: supplyPct, source: LUMBER_CAMP },
    ])
  })

  it('emits one modifier per rule, so a mixed neighbourhood nets out through the stack', () => {
    // camp | mill | house — the supplier on one side, the nuisance on the other.
    const city = strip(
      [at('mill', SAWMILL, 1, 0), at('camp', LUMBER_CAMP, 0, 0), at('h1', HOUSE, 2, 0, 0)],
      TOWN,
    )
    const mods = zoningModifiers(city.entities[0], city, registry, spatial)
    expect(mods).toHaveLength(2)
    // Same-type modifiers sum before multiplying across types (D4).
    expect(applyModifiers(1, mods)).toBeCloseTo(1 + supplyPct + nuisancePct, 10)
  })

  it('is only about orthogonal neighbours — a diagonal house is not a neighbour', () => {
    const city = makeCity({
      map: { width: 2, height: 2, tiles: ['grass', 'grass', 'grass', 'grass'] },
      entities: [at('mill', SAWMILL, 0, 0), at('h1', HOUSE, 1, 1, 0)],
      population: 50,
      era: { currentId: TOWN },
    })
    expect(zoningModifiers(city.entities[0], city, registry, spatial)).toEqual([])
  })

  it('emits nothing for a building with no neighbour rules', () => {
    const city = strip([at('camp', LUMBER_CAMP, 0, 0), at('h1', HOUSE, 1, 0, 0)], TOWN)
    expect(zoningModifiers(city.entities[0], city, registry, spatial)).toEqual([])
  })
})

describe('zoning reaches production through the modifier stack (never bespoke math)', () => {
  it('a nuisance-adjacent producer makes measurably less, and the cause is in the breakdown', () => {
    const clean = strip([at('mill', SAWMILL, 1, 0)], TOWN)
    const crowded = strip([at('mill', SAWMILL, 1, 0), at('h1', HOUSE, 0, 0, 0)], TOWN)

    const cleanRate = entityProduction(clean.entities[0], clean, registry, spatial)[0]
    const crowdedOut = entityProduction(crowded.entities[0], crowded, registry, spatial)[0]

    expect(crowdedOut.effective).toBeCloseTo(cleanRate.effective * (1 + nuisancePct), 10)
    // The breakdown carries the zoning modifier, so the panel can say *why* it dropped.
    expect(crowdedOut.modifiers.some((m) => m.type === ZONING_MODIFIER_TYPE)).toBe(true)
  })

  it('scales the whole recipe, so the input:output ratio is invariant (D23)', () => {
    const clean = strip([at('mill', SAWMILL, 1, 0)], TOWN)
    const crowded = strip([at('mill', SAWMILL, 1, 0), at('h1', HOUSE, 0, 0, 0)], TOWN)

    const ratio = (city: CityState): number => {
      const e = city.entities[0]
      const [out] = entityProduction(e, city, registry, spatial)
      const [inp] = entityConsumption(e, city, registry, spatial)
      return out.effective / inp.effective
    }
    // A penalised Sawmill draws proportionally *less* Wood as well as making fewer Planks: the
    // shared modifier set scales both sides, so zoning can never distort the recipe — it changes
    // throughput, never the trade.
    expect(ratio(crowded)).toBeCloseTo(ratio(clean), 10)
    const [crowdedIn] = entityConsumption(crowded.entities[0], crowded, registry, spatial)
    const [cleanIn] = entityConsumption(clean.entities[0], clean, registry, spatial)
    expect(crowdedIn.effective).toBeCloseTo(cleanIn.effective * (1 + nuisancePct), 10)
  })
})
