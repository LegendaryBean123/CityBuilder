// Grid coordinate math (§3.5, TDD §86) — the pure geometric substrate of the
// board. No game rules, no state, no terrain semantics: just deterministic
// coordinate ↔ index conversion, bounds, and the neighbour/radius/region query
// shapes the spatial service builds on. Row-major throughout: `index = y*w + x`.
//
// Kept generic (engine/) so the *board* is one concept and every spatial rule —
// orthogonal adjacency now, service radius and districts later — is expressed in
// terms of these primitives rather than re-deriving coordinate math per feature.

import type { GridPosition } from '../../types/state'

export interface GridDims {
  readonly width: number
  readonly height: number
}

/** Row-major flat index for (x, y). Caller guarantees in-bounds. */
export function toIndex(x: number, y: number, width: number): number {
  return y * width + x
}

/** Inverse of `toIndex`: the (x, y) at a flat index. */
export function fromIndex(index: number, width: number): GridPosition {
  return { x: index % width, y: Math.floor(index / width) }
}

/** True if (x, y) lies inside the grid. */
export function inBounds(x: number, y: number, dims: GridDims): boolean {
  return x >= 0 && y >= 0 && x < dims.width && y < dims.height
}

// The four orthogonal offsets (N, E, S, W) — the only adjacency M2 uses (D-M2:
// "orthogonal adjacency"). Diagonals are deliberately excluded.
const ORTHOGONAL: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

/**
 * The in-bounds orthogonal neighbours of (x, y), in fixed N/E/S/W order (the
 * order is stable so anything derived from it stays deterministic).
 */
export function orthogonalNeighbors(x: number, y: number, dims: GridDims): GridPosition[] {
  const out: GridPosition[] = []
  for (const [dx, dy] of ORTHOGONAL) {
    const nx = x + dx
    const ny = y + dy
    if (inBounds(nx, ny, dims)) out.push({ x: nx, y: ny })
  }
  return out
}

/**
 * All in-bounds tiles within Chebyshev distance `radius` of (x, y) — a square
 * ring block (the standard grid "service radius" shape, e.g. a market aura).
 * Includes the centre when `includeCenter` (default true). Radius 0 → just the
 * centre. Deterministic scan order: top-to-bottom, left-to-right.
 */
export function tilesInRadius(
  x: number,
  y: number,
  radius: number,
  dims: GridDims,
  includeCenter = true,
): GridPosition[] {
  const out: GridPosition[] = []
  for (let ny = y - radius; ny <= y + radius; ny++) {
    for (let nx = x - radius; nx <= x + radius; nx++) {
      if (!inBounds(nx, ny, dims)) continue
      if (!includeCenter && nx === x && ny === y) continue
      out.push({ x: nx, y: ny })
    }
  }
  return out
}

/**
 * All in-bounds tiles in the inclusive rectangle spanned by two corners (order of
 * corners does not matter). Deterministic scan order: top-to-bottom, left-to-right.
 */
export function tilesInRegion(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  dims: GridDims,
): GridPosition[] {
  const minX = Math.min(x0, x1)
  const maxX = Math.max(x0, x1)
  const minY = Math.min(y0, y1)
  const maxY = Math.max(y0, y1)
  const out: GridPosition[] = []
  for (let ny = minY; ny <= maxY; ny++) {
    for (let nx = minX; nx <= maxX; nx++) {
      if (inBounds(nx, ny, dims)) out.push({ x: nx, y: ny })
    }
  }
  return out
}
