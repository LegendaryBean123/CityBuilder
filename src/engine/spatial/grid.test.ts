import { describe, it, expect } from 'vitest'
import {
  fromIndex,
  inBounds,
  orthogonalNeighbors,
  tilesInRadius,
  tilesInRegion,
  toIndex,
  type GridDims,
} from './grid'

const dims: GridDims = { width: 4, height: 3 }

describe('grid coordinates', () => {
  it('round-trips index ↔ coordinate (row-major)', () => {
    for (let y = 0; y < dims.height; y++) {
      for (let x = 0; x < dims.width; x++) {
        const i = toIndex(x, y, dims.width)
        expect(fromIndex(i, dims.width)).toEqual({ x, y })
      }
    }
  })

  it('toIndex is row-major (y*width + x)', () => {
    expect(toIndex(0, 0, 4)).toBe(0)
    expect(toIndex(3, 0, 4)).toBe(3)
    expect(toIndex(0, 1, 4)).toBe(4)
    expect(toIndex(2, 2, 4)).toBe(10)
  })
})

describe('grid bounds', () => {
  it('accepts in-bounds and rejects out-of-bounds tiles', () => {
    expect(inBounds(0, 0, dims)).toBe(true)
    expect(inBounds(3, 2, dims)).toBe(true)
    expect(inBounds(-1, 0, dims)).toBe(false)
    expect(inBounds(0, -1, dims)).toBe(false)
    expect(inBounds(4, 0, dims)).toBe(false)
    expect(inBounds(0, 3, dims)).toBe(false)
  })
})

describe('orthogonal neighbours', () => {
  it('returns all four for an interior tile in N/E/S/W order', () => {
    expect(orthogonalNeighbors(1, 1, dims)).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
      { x: 0, y: 1 },
    ])
  })

  it('clips at corners (no diagonals, no out-of-bounds)', () => {
    expect(orthogonalNeighbors(0, 0, dims)).toEqual([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ])
  })

  it('clips at the opposite corner', () => {
    expect(orthogonalNeighbors(3, 2, dims)).toEqual([
      { x: 3, y: 1 },
      { x: 2, y: 2 },
    ])
  })
})

describe('radius queries (Chebyshev)', () => {
  it('radius 0 is just the centre', () => {
    expect(tilesInRadius(1, 1, 0, dims)).toEqual([{ x: 1, y: 1 }])
  })

  it('radius 1 is the 3×3 block, clipped to bounds', () => {
    const tiles = tilesInRadius(0, 0, 1, dims)
    expect(tiles).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ])
  })

  it('can exclude the centre', () => {
    const tiles = tilesInRadius(1, 1, 1, dims, false)
    expect(tiles).not.toContainEqual({ x: 1, y: 1 })
    expect(tiles).toHaveLength(8)
  })
})

describe('region queries', () => {
  it('returns the inclusive rectangle regardless of corner order', () => {
    const a = tilesInRegion(0, 0, 1, 1, dims)
    const b = tilesInRegion(1, 1, 0, 0, dims)
    expect(a).toEqual(b)
    expect(a).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ])
  })

  it('clips a region that spills past the edge', () => {
    const tiles = tilesInRegion(2, 1, 10, 10, dims)
    expect(tiles).toEqual([
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ])
  })
})
