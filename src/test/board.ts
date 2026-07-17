// Shared test helpers for the board (M2). Placement now depends on generated
// terrain, so tests that want a *base-rate* producer must place it away from
// forest, and adjacency tests want a tile next to forest. Deriving these from the
// generated map (rather than hardcoding coords) keeps the tests seed-agnostic.

import type { MapState } from '../types/state'
import { FOREST, GRASS } from '../content'
import { orthogonalNeighbors, toIndex } from '../engine/spatial/grid'

function terrainAt(map: MapState, x: number, y: number): string {
  return map.tiles[toIndex(x, y, map.width)]
}

function adjacentForestCount(map: MapState, x: number, y: number): number {
  return orthogonalNeighbors(x, y, map).filter((n) => terrainAt(map, n.x, n.y) === FOREST).length
}

/** A grass tile with no orthogonal forest — a Lumber Camp here runs at base rate. */
export function plainGrassTile(map: MapState): { x: number; y: number } {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (terrainAt(map, x, y) === GRASS && adjacentForestCount(map, x, y) === 0) return { x, y }
    }
  }
  throw new Error('no plain grass tile on this map')
}

/** A grass tile adjacent to at least one forest, with its forest-neighbour count. */
export function forestAdjacentGrassTile(
  map: MapState,
): { x: number; y: number; forests: number } | null {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (terrainAt(map, x, y) !== GRASS) continue
      const forests = adjacentForestCount(map, x, y)
      if (forests > 0) return { x, y, forests }
    }
  }
  return null
}
