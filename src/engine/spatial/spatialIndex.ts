// A SpatialIndex is a queryable snapshot of the board bound to one (map, entities)
// pair: terrain lookup + O(1) tile→entity occupancy + the grid queries. It is a
// *pure* function of its inputs (build it, query it, throw it away) — building it
// is the only non-trivial work, so the service (below, spatialService.ts) memoises
// it on identity and reuses it across ticks. This is what makes "cached spatial
// queries, invalidated only on placement" true without any hidden mutable state:
// a rebuilt index is byte-for-byte the same as the cached one.

import type { GridPosition, MapState } from '../../types/state'
import {
  inBounds,
  orthogonalNeighbors,
  tilesInRadius,
  tilesInRegion,
  toIndex,
  type GridDims,
} from './grid'

/** The minimal entity shape occupancy needs — EntityState conforms structurally. */
export interface PlacedEntity {
  readonly id: string
  readonly position: GridPosition
}

export interface SpatialIndex {
  readonly dims: GridDims
  /** Terrain id at (x, y), or undefined if out of bounds. */
  terrainAt(x: number, y: number): string | undefined
  /** Id of the entity occupying (x, y), or undefined if empty/out of bounds. */
  entityIdAt(x: number, y: number): string | undefined
  /** True if a tile holds an entity. */
  isOccupied(x: number, y: number): boolean
  /** In-bounds orthogonal (N/E/S/W) neighbours of (x, y). */
  orthogonalNeighbors(x: number, y: number): GridPosition[]
  /** In-bounds tiles within Chebyshev `radius` (centre included). */
  tilesInRadius(x: number, y: number, radius: number): GridPosition[]
  /** In-bounds tiles in the inclusive rectangle between two corners. */
  tilesInRegion(x0: number, y0: number, x1: number, y1: number): GridPosition[]
}

/**
 * Build a queryable index over a board. Pure: same inputs → an index that answers
 * identically. The occupancy map (tile index → entity id) is the cached structure
 * that would otherwise be rebuilt every tick.
 */
export function buildSpatialIndex(
  map: MapState,
  entities: ReadonlyArray<PlacedEntity>,
): SpatialIndex {
  const dims: GridDims = { width: map.width, height: map.height }

  const occupancy = new Map<number, string>()
  for (const entity of entities) {
    const { x, y } = entity.position
    if (inBounds(x, y, dims)) occupancy.set(toIndex(x, y, map.width), entity.id)
  }

  return {
    dims,
    terrainAt: (x, y) => (inBounds(x, y, dims) ? map.tiles[toIndex(x, y, map.width)] : undefined),
    entityIdAt: (x, y) =>
      inBounds(x, y, dims) ? occupancy.get(toIndex(x, y, map.width)) : undefined,
    isOccupied: (x, y) => inBounds(x, y, dims) && occupancy.has(toIndex(x, y, map.width)),
    orthogonalNeighbors: (x, y) => orthogonalNeighbors(x, y, dims),
    tilesInRadius: (x, y, radius) => tilesInRadius(x, y, radius, dims),
    tilesInRegion: (x0, y0, x1, y1) => tilesInRegion(x0, y0, x1, y1, dims),
  }
}
