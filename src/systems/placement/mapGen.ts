// Seeded procedural map generation (P2, §3.5). Terrain is grown deterministically
// from the city's seeded RNG (D2) — same seed ⇒ identical map, forever — so a
// pinned playtest seed yields a comparable world and offline replay/tests are
// reproducible. There is no Math.random here; every draw threads the RngState.
//
// The generator is content-authoring, not game logic: it *places* terrain ids, it
// never branches on them to change behaviour. It lays a water edge (an unbuildable
// border), grows a few forest clusters (the Lumber Camp's adjacency payoff), and
// scatters rock nodes (the future Quarry's), always leaving ample buildable grass.

import type { MapState, RngState } from '../../types/state'
import { nextInt } from '../../engine/rng/rng'
import { inBounds, toIndex, type GridDims } from '../../engine/spatial/grid'
import { clamp } from '../../utils/math'
import { FOREST, GRASS, ROCK, WATER } from '../../content/terrain'

// [tuning] Board size for M2: small enough to reason about, big enough that
// placement has real choices. Fixed for now (land expansion is M4).
export const BOARD_WIDTH = 8
export const BOARD_HEIGHT = 8

// [tuning] Feature budget for an 8×8 board — sparse, so grass dominates and the
// board never generates itself into an unplayable (nowhere-to-build) state.
const FOREST_CLUSTERS = 3
const FOREST_CLUSTER_STEPS = 4 // tiles grown per cluster via an orthogonal walk
const ROCK_NODES = 3

// Orthogonal steps for the cluster walk (N/E/S/W). Kept local: this is generation,
// not the adjacency rule.
const WALK: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

/**
 * Generate a board of `width`×`height`, threading `rng` and returning the advanced
 * RNG state so the caller continues the same deterministic sequence. Features are
 * painted only onto grass, so earlier features (the water edge) survive later ones.
 */
export function generateMap(
  width: number,
  height: number,
  rng: RngState,
): { map: MapState; rng: RngState } {
  const dims: GridDims = { width, height }
  const tiles: string[] = new Array<string>(width * height).fill(GRASS)
  let state = rng

  const paintGrass = (x: number, y: number, terrain: string): void => {
    if (!inBounds(x, y, dims)) return
    const i = toIndex(x, y, width)
    if (tiles[i] === GRASS) tiles[i] = terrain // never overwrite a placed feature
  }

  // 1. Water edge: pick one of the four edges and lay a strip of water along it.
  const edgeDraw = nextInt(state, 0, 3)
  state = edgeDraw.state
  const edge = edgeDraw.value // 0=top, 1=right, 2=bottom, 3=left
  const along = edge % 2 === 0 ? width : height
  for (let t = 0; t < along; t++) {
    if (edge === 0) paintGrass(t, 0, WATER)
    else if (edge === 1) paintGrass(width - 1, t, WATER)
    else if (edge === 2) paintGrass(t, height - 1, WATER)
    else paintGrass(0, t, WATER)
  }

  // 2. Forest clusters: a seed tile grown by a short orthogonal random walk, clamped
  // in-bounds so the whole cluster lands on the board.
  for (let c = 0; c < FOREST_CLUSTERS; c++) {
    const sx = nextInt(state, 0, width - 1)
    state = sx.state
    const sy = nextInt(state, 0, height - 1)
    state = sy.state
    let cx = sx.value
    let cy = sy.value
    for (let step = 0; step < FOREST_CLUSTER_STEPS; step++) {
      paintGrass(cx, cy, FOREST)
      const dir = nextInt(state, 0, 3)
      state = dir.state
      const [dx, dy] = WALK[dir.value]
      cx = clamp(cx + dx, 0, width - 1)
      cy = clamp(cy + dy, 0, height - 1)
    }
  }

  // 3. Rock nodes: scattered singles.
  for (let r = 0; r < ROCK_NODES; r++) {
    const rx = nextInt(state, 0, width - 1)
    state = rx.state
    const ry = nextInt(state, 0, height - 1)
    state = ry.state
    paintGrass(rx.value, ry.value, ROCK)
  }

  return { map: { width, height, tiles }, rng: state }
}
