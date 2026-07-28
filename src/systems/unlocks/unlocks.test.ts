// Data-driven unlocks (M4, R5) — the generic prerequisite system. These assert the
// milestone cadence (Quarry @ 3 buildings, Market @ pop 8) is driven entirely by the
// `requires` data on the defs and a generic evaluator, and that a building with no
// requirements is always available. The Requirement vocabulary is what M9's tech tree
// will reuse, so it is tested as its own primitive.

import { describe, it, expect } from 'vitest'
import {
  isBuildingUnlocked,
  meetsAll,
  meetsRequirement,
  unlockedBuildings,
  unmetRequirements,
} from './unlocks'
import { createInitialCity } from '../sim/pipeline'
import { buildRegistry, LUMBER_CAMP, FARM, HOUSE, QUARRY, MARKET, WOOD } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()

const entity = (id: string, defId: string): EntityState => ({
  id,
  defId,
  position: { x: 0, y: 0 },
  workers: 0,
})

/** A city with a given number of placed buildings and a population. */
function cityWith(buildingCount: number, population: number): CityState {
  const base = createInitialCity(registry, 1)
  const entities = Array.from({ length: buildingCount }, (_, i) => entity(`e${i}`, LUMBER_CAMP))
  return { ...base, entities, population }
}

describe('generic requirement evaluator (the M9-reusable primitive)', () => {
  it('buildingCount: satisfied once enough buildings are placed', () => {
    expect(meetsRequirement({ kind: 'buildingCount', min: 3 }, cityWith(2, 0), registry)).toBe(
      false,
    )
    expect(meetsRequirement({ kind: 'buildingCount', min: 3 }, cityWith(3, 0), registry)).toBe(true)
  })

  it('buildingCount with a defId counts only that building', () => {
    const base = createInitialCity(registry, 1)
    const mixed: CityState = {
      ...base,
      entities: [entity('a', LUMBER_CAMP), entity('b', FARM), entity('c', FARM)],
    }
    expect(meetsRequirement({ kind: 'buildingCount', min: 2, defId: FARM }, mixed, registry)).toBe(
      true,
    )
    expect(
      meetsRequirement({ kind: 'buildingCount', min: 2, defId: LUMBER_CAMP }, mixed, registry),
    ).toBe(false)
  })

  it('population: satisfied at or above the threshold', () => {
    expect(meetsRequirement({ kind: 'population', min: 8 }, cityWith(0, 7), registry)).toBe(false)
    expect(meetsRequirement({ kind: 'population', min: 8 }, cityWith(0, 8), registry)).toBe(true)
  })

  it('resourceAmount: reads the live ledger', () => {
    const base = createInitialCity(registry, 1)
    const c: CityState = {
      ...base,
      resources: { ...base.resources, [WOOD]: { amount: 50, cap: 100 } },
    }
    expect(
      meetsRequirement({ kind: 'resourceAmount', resourceId: WOOD, min: 100 }, c, registry),
    ).toBe(false)
    expect(
      meetsRequirement({ kind: 'resourceAmount', resourceId: WOOD, min: 50 }, c, registry),
    ).toBe(true)
  })

  it('meetsAll: empty requirements are always satisfied (no gate → always unlocked)', () => {
    expect(meetsAll(undefined, cityWith(0, 0), registry)).toBe(true)
    expect(meetsAll([], cityWith(0, 0), registry)).toBe(true)
  })
})

describe('building unlock cadence (data-driven, M4)', () => {
  it('the starter set is available from the first tick', () => {
    const city = createInitialCity(registry, 1)
    expect(isBuildingUnlocked(LUMBER_CAMP, city, registry)).toBe(true)
    expect(isBuildingUnlocked(FARM, city, registry)).toBe(true)
    expect(isBuildingUnlocked(HOUSE, city, registry)).toBe(true)
  })

  it('the Quarry unlocks at 3 buildings', () => {
    expect(isBuildingUnlocked(QUARRY, cityWith(2, 0), registry)).toBe(false)
    expect(isBuildingUnlocked(QUARRY, cityWith(3, 0), registry)).toBe(true)
  })

  it('the Market unlocks at population 8', () => {
    expect(isBuildingUnlocked(MARKET, cityWith(0, 7), registry)).toBe(false)
    expect(isBuildingUnlocked(MARKET, cityWith(0, 8), registry)).toBe(true)
  })

  it('unlockedBuildings returns exactly the currently-available catalog', () => {
    const early = unlockedBuildings(cityWith(1, 3), registry).map((d) => d.id)
    expect(early).toEqual(expect.arrayContaining([LUMBER_CAMP, FARM, HOUSE]))
    expect(early).not.toContain(QUARRY)
    expect(early).not.toContain(MARKET)

    const later = unlockedBuildings(cityWith(3, 8), registry).map((d) => d.id)
    expect(later).toEqual(expect.arrayContaining([QUARRY, MARKET]))
  })

  it('unlocks are non-sticky: dropping below a gate re-locks the buy option', () => {
    expect(isBuildingUnlocked(MARKET, cityWith(0, 8), registry)).toBe(true)
    expect(isBuildingUnlocked(MARKET, cityWith(0, 7), registry)).toBe(false)
  })

  it('reports human-readable unmet requirements for a locked building', () => {
    expect(unmetRequirements(QUARRY, cityWith(1, 0), registry)).toEqual(['Build 3 buildings'])
    expect(unmetRequirements(MARKET, cityWith(0, 5), registry)).toEqual(['Reach population 8'])
    expect(unmetRequirements(LUMBER_CAMP, cityWith(0, 0), registry)).toEqual([])
  })
})
