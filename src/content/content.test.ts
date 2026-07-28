import { describe, it, expect } from 'vitest'
import {
  buildRegistry,
  LUMBER_CAMP,
  FARM,
  HOUSE,
  QUARRY,
  MARKET,
  SAWMILL,
  WORKSHOP,
  TOWN_HALL,
  WOOD,
  FOOD,
  STONE,
  PLANKS,
  TOOLS,
  VILLAGE,
} from './index'
import { createRegistry } from '../engine/registry/registry'

// Content validation (R4): every string-ID reference in shipped data must
// resolve. buildRegistry() validates on construction, so a passing build is the
// proof; the explicit loop guards against a future def slipping a bad reference.
describe('shipped content', () => {
  it('assembles and validates without error', () => {
    expect(() => buildRegistry()).not.toThrow()
  })

  it('defines the M1 content (Wood + Lumber Camp)', () => {
    const reg = buildRegistry()
    expect(reg.getResource(WOOD).name).toBe('Wood')
    expect(reg.getBuilding(LUMBER_CAMP).cost[WOOD]).toBeGreaterThan(0)
  })

  it('defines the M3 content (Food + Stone; Farm, House, Quarry) with valid components', () => {
    const reg = buildRegistry()
    expect(reg.getResource(FOOD).name).toBe('Food')
    expect(reg.getResource(STONE).name).toBe('Stone')

    // Farm produces Food and is staffable; House provides housing; Quarry mines Stone.
    const farm = reg.getBuilding(FARM)
    expect(farm.components.some((c) => c.kind === 'producer')).toBe(true)
    expect(farm.components.some((c) => c.kind === 'workforce')).toBe(true)

    const house = reg.getBuilding(HOUSE)
    expect(house.components.some((c) => c.kind === 'housing')).toBe(true)

    const quarry = reg.getBuilding(QUARRY)
    const quarryOut = quarry.components.find((c) => c.kind === 'producer')
    expect(quarryOut?.kind === 'producer' && quarryOut.outputs[0].resourceId).toBe(STONE)
  })

  it('defines the M4 content (Market with a service_aura + data-driven unlocks)', () => {
    const reg = buildRegistry()
    const market = reg.getBuilding(MARKET)
    const aura = market.components.find((c) => c.kind === 'service_aura')
    expect(aura?.kind === 'service_aura' && aura.radius).toBeGreaterThan(0)
    expect(aura?.kind === 'service_aura' && aura.percent).toBeGreaterThan(0)
    // The two milestone gates are authored as data, not code.
    expect(reg.getBuilding(QUARRY).requires).toEqual([{ kind: 'buildingCount', min: 3 }])
    expect(reg.getBuilding(MARKET).requires).toEqual([{ kind: 'population', min: 8 }])
    // Starter buildings carry no gate (available from tick 0).
    expect(reg.getBuilding(LUMBER_CAMP).requires).toBeUndefined()
  })

  it('defines the M7 production chains (Planks + Tools; Sawmill, Workshop, Town Hall) as data', () => {
    const reg = buildRegistry()
    // Refined resources exist as ordinary data — nothing marks them "refined" in code.
    expect(reg.getResource(PLANKS).name).toBe('Planks')
    expect(reg.getResource(TOOLS).name).toBe('Tools')

    // Chain 1: the Sawmill is a single-input recipe — consumes Wood, produces Planks.
    const sawmill = reg.getBuilding(SAWMILL)
    const sawRecipe = sawmill.components.find((c) => c.kind === 'producer')
    expect(sawRecipe?.kind === 'producer' && sawRecipe.inputs?.[0].resourceId).toBe(WOOD)
    expect(sawRecipe?.kind === 'producer' && sawRecipe.outputs[0].resourceId).toBe(PLANKS)
    // It wants the timber region via the *reused* terrain-adjacency seam (D11), not bespoke code.
    expect(sawmill.adjacencyBonuses?.some((b) => b.terrain === 'forest')).toBe(true)

    // Chain 2: the Workshop is a MULTI-input factory — Planks + Stone → Tools.
    const workshop = reg.getBuilding(WORKSHOP)
    const wsRecipe = workshop.components.find((c) => c.kind === 'producer')
    const inputIds =
      wsRecipe?.kind === 'producer' ? (wsRecipe.inputs ?? []).map((i) => i.resourceId) : []
    expect(inputIds).toContain(PLANKS)
    expect(inputIds).toContain(STONE)
    expect(wsRecipe?.kind === 'producer' && wsRecipe.outputs[0].resourceId).toBe(TOOLS)

    // The chain gates itself via the D16 Requirement vocabulary (no new evaluator), now on two
    // axes (M10): the *era* reveals the refining tier at once, and resourceAmount gates still
    // force the chain to be built in order within it — Workshop after Planks exist, Town Hall
    // after Tools do. Two requirement kinds side by side on one def, one generic evaluator.
    expect(reg.getBuilding(SAWMILL).requires).toEqual([{ kind: 'eraAtLeast', eraId: VILLAGE }])
    expect(reg.getBuilding(WORKSHOP).requires).toEqual([
      { kind: 'eraAtLeast', eraId: VILLAGE },
      { kind: 'resourceAmount', resourceId: PLANKS, min: 10 },
    ])
    expect(reg.getBuilding(TOWN_HALL).requires).toEqual([
      { kind: 'eraAtLeast', eraId: VILLAGE },
      { kind: 'resourceAmount', resourceId: TOOLS, min: 5 },
    ])
    // The Town Hall is a higher-tier building bought with the refined good it descends from.
    expect(reg.getBuilding(TOWN_HALL).cost[TOOLS]).toBeGreaterThan(0)
  })

  it('rejects a recipe input that references an unknown resource (§12.7)', () => {
    expect(() =>
      createRegistry({
        resources: [
          { id: WOOD, name: 'Wood', baseCap: 100 },
          { id: PLANKS, name: 'Planks', baseCap: 100 },
        ],
        terrain: [],
        buildings: [
          {
            id: 'bad_recipe',
            name: 'Bad',
            cost: { [WOOD]: 1 },
            components: [
              {
                kind: 'producer',
                inputs: [{ resourceId: 'nope', ratePerSec: 1 }],
                outputs: [{ resourceId: PLANKS, ratePerSec: 1 }],
              },
            ],
          },
        ],
      }),
    ).toThrow()
  })

  it('rejects an invalid service_aura (radius/percent) at load — content validation (§12.7)', () => {
    expect(() =>
      createRegistry({
        resources: [{ id: WOOD, name: 'Wood', baseCap: 100 }],
        terrain: [],
        buildings: [
          {
            id: 'bad_market',
            name: 'Bad',
            cost: { [WOOD]: 1 },
            components: [{ kind: 'service_aura', radius: 0, percent: 0.1 }],
          },
        ],
      }),
    ).toThrow()
  })

  it('rejects an unlock requirement that references unknown content', () => {
    expect(() =>
      createRegistry({
        resources: [{ id: WOOD, name: 'Wood', baseCap: 100 }],
        terrain: [],
        buildings: [
          {
            id: 'bad_gate',
            name: 'Bad',
            cost: { [WOOD]: 1 },
            components: [],
            requires: [{ kind: 'resourceAmount', resourceId: 'nope', min: 1 }],
          },
        ],
      }),
    ).toThrow()
  })

  it('every building cost and producer output references a real resource', () => {
    const reg = buildRegistry()
    for (const building of reg.allBuildings()) {
      for (const resourceId of Object.keys(building.cost)) {
        expect(reg.findResource(resourceId), `cost ${resourceId}`).toBeDefined()
      }
      for (const component of building.components) {
        if (component.kind !== 'producer') continue
        for (const input of component.inputs ?? []) {
          expect(reg.findResource(input.resourceId), `input ${input.resourceId}`).toBeDefined()
        }
        for (const output of component.outputs) {
          expect(reg.findResource(output.resourceId), `output ${output.resourceId}`).toBeDefined()
        }
      }
    }
  })
})
