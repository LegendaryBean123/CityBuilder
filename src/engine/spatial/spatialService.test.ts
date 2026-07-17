import { describe, it, expect } from 'vitest'
import { buildSpatialIndex, type PlacedEntity } from './spatialIndex'
import { createSpatialService } from './spatialService'
import type { MapState } from '../../types/state'

// A 3×3 board: all grass except a forest at (1,0).
const map: MapState = {
  width: 3,
  height: 3,
  tiles: ['grass', 'forest', 'grass', 'grass', 'grass', 'grass', 'grass', 'grass', 'grass'],
}

const entities: PlacedEntity[] = [
  { id: 'e1', position: { x: 1, y: 1 } },
  { id: 'e2', position: { x: 2, y: 2 } },
]

describe('spatial index queries', () => {
  const index = buildSpatialIndex(map, entities)

  it('reads terrain by coordinate', () => {
    expect(index.terrainAt(1, 0)).toBe('forest')
    expect(index.terrainAt(0, 0)).toBe('grass')
    expect(index.terrainAt(9, 9)).toBeUndefined()
  })

  it('resolves occupancy (tile → entity id)', () => {
    expect(index.entityIdAt(1, 1)).toBe('e1')
    expect(index.entityIdAt(2, 2)).toBe('e2')
    expect(index.entityIdAt(0, 0)).toBeUndefined()
    expect(index.isOccupied(1, 1)).toBe(true)
    expect(index.isOccupied(0, 0)).toBe(false)
  })

  it('answers neighbour queries against its own dims', () => {
    expect(index.orthogonalNeighbors(0, 0)).toEqual([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ])
  })
})

describe('spatial service caching + invalidation', () => {
  it('returns the same index instance for the same (map, entities) — no per-tick rebuild', () => {
    const service = createSpatialService()
    const a = service.index(map, entities)
    const b = service.index(map, entities)
    expect(b).toBe(a) // cache hit — this is the "not recomputed every tick" guarantee
  })

  it('rebuilds when the entities array identity changes (a placement op)', () => {
    const service = createSpatialService()
    const a = service.index(map, entities)
    const moved: PlacedEntity[] = [{ id: 'e1', position: { x: 0, y: 0 } }, entities[1]]
    const b = service.index(map, moved)
    expect(b).not.toBe(a) // invalidated by the new array
    expect(b.entityIdAt(0, 0)).toBe('e1')
    expect(b.entityIdAt(1, 1)).toBeUndefined()
  })

  it('rebuilds when the terrain map identity changes under a stable entities array', () => {
    const service = createSpatialService()
    const a = service.index(map, entities)
    const map2: MapState = { ...map, tiles: [...map.tiles] }
    const b = service.index(map2, entities)
    expect(b).not.toBe(a)
  })

  it('a cache miss produces an index identical in behaviour to a hit (memo is transparent)', () => {
    const service = createSpatialService()
    const cached = service.index(map, entities)
    const fresh = buildSpatialIndex(map, entities)
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        expect(cached.entityIdAt(x, y)).toBe(fresh.entityIdAt(x, y))
        expect(cached.terrainAt(x, y)).toBe(fresh.terrainAt(x, y))
      }
    }
  })
})
