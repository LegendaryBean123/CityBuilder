import { describe, it, expect } from 'vitest'
import { buildRegistry, LUMBER_CAMP, FARM, HOUSE, QUARRY, MARKET, WOOD, FOOD, STONE } from './index'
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
        for (const output of component.outputs) {
          expect(reg.findResource(output.resourceId), `output ${output.resourceId}`).toBeDefined()
        }
      }
    }
  })
})
