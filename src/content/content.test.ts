import { describe, it, expect } from 'vitest'
import { buildRegistry, LUMBER_CAMP, FARM, HOUSE, QUARRY, WOOD, FOOD, STONE } from './index'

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
