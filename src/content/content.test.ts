import { describe, it, expect } from 'vitest'
import { buildRegistry, LUMBER_CAMP, WOOD } from './index'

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
