// Land expansion (M4) — the "space brake". The initial board (M2) is a fixed 8×8;
// this grows it a step at a time so the player can Buy More → Expand → Rearrange.
// Pure over CityState (no React, no wall-clock, no Math.random) — new frontier
// terrain is grown from the city's own seeded RNG (D2), so expansion is
// deterministic and replay-safe.
//
// Three integrations fall out *for free* from existing seams, which is why this is
// an addition, not a redesign:
//   • Persistence — the board is just `{width,height,tiles}`; tolerant save loading
//     already validates arbitrary consistent dimensions (§8.3), so a grown board
//     round-trips with no migration and CURRENT_SAVE_VERSION is unchanged.
//   • Spatial caching — the service memoises on `(map, entities)` identity (D10);
//     expansion returns a *new* map object under the *same* entities array, which is
//     exactly the "map changed under stable entities" cache-miss the service was
//     written to handle. No cache-busting code needed.
//   • Placement & undo — growth is *origin-preserving* (every existing tile keeps
//     its (x,y) and every entity its coordinates), so nothing already placed moves
//     and no pending spatial-undo entry (D5) is invalidated; the board only gains
//     buildable frontier. Expansion is itself a *purchase* (it debits resources),
//     so — like `buyBuilding` — it is deliberately not on the spatial-undo stack;
//     undo stays economy-free (D5).

import type { CityState, MapState, RngState } from '../../types/state'
import { nextInt } from '../../engine/rng/rng'
import { inBounds, toIndex, type GridDims } from '../../engine/spatial/grid'
import { clamp } from '../../utils/math'
import { FOREST, GRASS, ROCK, WOOD, STONE } from '../../content'
import { canAfford, spend } from '../economy/economy'
import { BOARD_WIDTH } from './mapGen'

// [tuning] Each purchase adds this many tiles to *each* dimension (8×8 → 10×10 → …).
export const EXPANSION_STEP = 2

// [tuning] The board never grows past this — land is a *brake*, not an infinite
// canvas. 16×16 (four expansions) keeps a large-city layout bounded and the tick cheap.
export const MAX_BOARD_SIZE = 16

// [tuning] Base expansion cost, escalating linearly with how many you've already
// bought, so each parcel is a real economic decision (the brake bites harder later).
const BASE_WOOD_COST = 100
const BASE_STONE_COST = 40

// [tuning] Frontier feature budget per expansion — a little new forest/rock so each
// parcel opens *new* adjacency decisions, not just blank grass.
const FRONTIER_FOREST_STEPS = 3
const FRONTIER_ROCKS = 1

// Orthogonal walk offsets for growing a forest cluster (N/E/S/W). Local to
// generation, like mapGen's — this paints terrain, it never branches on it.
const WALK: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

/** How many expansions the current board reflects (derived from its size — no stored count). */
export function expansionsPurchased(city: CityState): number {
  return Math.max(0, Math.floor((city.map.width - BOARD_WIDTH) / EXPANSION_STEP))
}

/** True once the board has reached the maximum size (no further expansion possible). */
export function isBoardMaxed(city: CityState): boolean {
  return city.map.width + EXPANSION_STEP > MAX_BOARD_SIZE
}

/**
 * The cost of the *next* land expansion, or null if the board is already maxed. Cost
 * escalates with the number already purchased so land stays a meaningful brake.
 */
export function landExpansionCost(city: CityState): Readonly<Record<string, number>> | null {
  if (isBoardMaxed(city)) return null
  const step = expansionsPurchased(city) + 1
  return { [WOOD]: BASE_WOOD_COST * step, [STONE]: BASE_STONE_COST * step }
}

/** Whether the player can expand now: the board isn't maxed and the cost is affordable. */
export function canExpandLand(city: CityState): boolean {
  const cost = landExpansionCost(city)
  return cost !== null && canAfford(city, cost)
}

/**
 * Grow a map by `addW`×`addH`, preserving every existing tile at its (x,y) and
 * painting deterministic terrain onto the new frontier (the L-shaped region outside
 * the old bounds). Threads and returns the advanced RNG so the caller continues the
 * same sequence. Features land only on frontier grass, so nothing existing changes.
 */
export function growMap(
  map: MapState,
  addW: number,
  addH: number,
  rng: RngState,
): { map: MapState; rng: RngState } {
  const width = map.width + addW
  const height = map.height + addH
  const dims: GridDims = { width, height }
  const tiles: string[] = new Array<string>(width * height).fill(GRASS)

  // Copy old terrain into the same coordinates (origin-preserving).
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      tiles[toIndex(x, y, width)] = map.tiles[toIndex(x, y, map.width)]
    }
  }

  const isFrontier = (x: number, y: number): boolean => x >= map.width || y >= map.height
  const paintFrontierGrass = (x: number, y: number, terrain: string): void => {
    if (!inBounds(x, y, dims) || !isFrontier(x, y)) return
    const i = toIndex(x, y, width)
    if (tiles[i] === GRASS) tiles[i] = terrain // never overwrite a placed feature
  }

  // Collect frontier tiles so features are seeded *within* the new land, deterministically.
  const frontier: { x: number; y: number }[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isFrontier(x, y)) frontier.push({ x, y })
    }
  }

  let state = rng
  if (frontier.length > 0) {
    // A forest cluster grown by a short orthogonal walk from a frontier seed tile.
    const pick = nextInt(state, 0, frontier.length - 1)
    state = pick.state
    let cx = frontier[pick.value].x
    let cy = frontier[pick.value].y
    for (let step = 0; step < FRONTIER_FOREST_STEPS; step++) {
      paintFrontierGrass(cx, cy, FOREST)
      const dir = nextInt(state, 0, 3)
      state = dir.state
      const [dx, dy] = WALK[dir.value]
      cx = clamp(cx + dx, 0, width - 1)
      cy = clamp(cy + dy, 0, height - 1)
    }

    // Scattered rock node(s) on the frontier.
    for (let r = 0; r < FRONTIER_ROCKS; r++) {
      const rp = nextInt(state, 0, frontier.length - 1)
      state = rp.state
      paintFrontierGrass(frontier[rp.value].x, frontier[rp.value].y, ROCK)
    }
  }

  return { map: { width, height, tiles }, rng: state }
}

export interface ExpandResult {
  readonly city: CityState
  /** Whether the expansion applied. On false the city is returned unchanged (identity preserved). */
  readonly ok: boolean
}

/**
 * Buy one land expansion: debit the escalating cost, grow the board by EXPANSION_STEP
 * in each dimension (origin-preserving), and store the advanced RNG. Returns the city
 * unchanged with ok=false when the board is maxed or the player can't afford it.
 */
export function expandLand(city: CityState): ExpandResult {
  const cost = landExpansionCost(city)
  if (cost === null || !canAfford(city, cost)) return { city, ok: false }

  const debited = spend(city, cost)
  const { map, rng } = growMap(debited.map, EXPANSION_STEP, EXPANSION_STEP, debited.rng)
  return { city: { ...debited, map, rng }, ok: true }
}
