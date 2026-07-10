import { describe, it, expect } from 'vitest'
import { createRegistry, ContentValidationError } from './registry'
import type { ContentCatalog } from '../../types/content'

const wood = { id: 'wood', name: 'Wood', baseCap: 100 }
const validCatalog: ContentCatalog = {
  resources: [wood],
  buildings: [
    {
      id: 'camp',
      name: 'Camp',
      cost: { wood: 25 },
      components: [{ kind: 'producer', outputs: [{ resourceId: 'wood', ratePerSec: 1 }] }],
    },
  ],
}

describe('content registry validation (§12.7)', () => {
  it('builds and serves definitions by id', () => {
    const reg = createRegistry(validCatalog)
    expect(reg.getResource('wood').name).toBe('Wood')
    expect(reg.getBuilding('camp').cost.wood).toBe(25)
    expect(reg.allBuildings()).toHaveLength(1)
  })

  it('throws when a building costs an unknown resource', () => {
    const bad: ContentCatalog = {
      resources: [wood],
      buildings: [{ id: 'x', name: 'X', cost: { gold: 5 }, components: [] }],
    }
    expect(() => createRegistry(bad)).toThrow(ContentValidationError)
  })

  it('throws when a producer outputs an unknown resource', () => {
    const bad: ContentCatalog = {
      resources: [wood],
      buildings: [
        {
          id: 'x',
          name: 'X',
          cost: {},
          components: [{ kind: 'producer', outputs: [{ resourceId: 'plutonium', ratePerSec: 1 }] }],
        },
      ],
    }
    expect(() => createRegistry(bad)).toThrow(/plutonium/)
  })

  it('throws on duplicate ids', () => {
    const bad: ContentCatalog = { resources: [wood, wood], buildings: [] }
    expect(() => createRegistry(bad)).toThrow(ContentValidationError)
  })

  it('throws when looking up an unknown id', () => {
    const reg = createRegistry(validCatalog)
    expect(() => reg.getBuilding('nope')).toThrow(ContentValidationError)
    expect(reg.findBuilding('nope')).toBeUndefined()
  })
})
