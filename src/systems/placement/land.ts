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
//
// Frontier terrain comes from the *same* `terrainAt(seed, x, y)` field the initial
// map is generated from (mapGen.ts). Because that field is a pure function of world
// coordinates, the new right/bottom band simply reveals more of the one continuous
// world — a forest clump or the river that reached the old edge keeps going into the
// new land instead of stopping at the seam. Sampling consumes no RNG draws, so the
// threaded RngState is returned unchanged.

import type { CityState, MapState, RngState } from '../../types/state'
import { toIndex } from '../../engine/spatial/grid'
import { WOOD, STONE } from '../../content'
import { canAfford, spend } from '../economy/economy'
import { BOARD_WIDTH, BOARD_HEIGHT, terrainAt } from './mapGen'

// [tuning] Each purchase adds this many tiles to *each* dimension (8×8 → 9×9 → …).
// A step of 1 makes expansion a fine-grained brake: one ring of frontier at a time.
export const EXPANSION_STEP = 1

// [tuning] The board never grows past this — land is a *brake*, not an infinite
// canvas. 16×16 (eight expansions at the 1-tile step) keeps a large-city layout
// bounded and the tick cheap.
export const MAX_BOARD_SIZE = 16

// [tuning] Base expansion cost, escalating linearly with how many you've already
// bought, so each parcel is a real economic decision (the brake bites harder later).
const BASE_WOOD_COST = 100
const BASE_STONE_COST = 40

/**
 * How many expansions the current board reflects (derived from its size — no stored count).
 * Growth adds EXPANSION_STEP to *both* dimensions per purchase, so either dimension's delta
 * from its initial gives the count; we take the max so a non-square board (should the
 * initial dims ever differ) still reports correctly rather than assuming width == height.
 */
export function expansionsPurchased(city: CityState): number {
  const grownW = city.map.width - BOARD_WIDTH
  const grownH = city.map.height - BOARD_HEIGHT
  return Math.max(0, Math.floor(Math.max(grownW, grownH) / EXPANSION_STEP))
}

/**
 * True once the board has reached the maximum size (no further expansion possible). The
 * larger dimension hits the cap first (both grow together), so gate on it — not on width
 * alone, which would let a non-square board grow one side past MAX_BOARD_SIZE.
 */
export function isBoardMaxed(city: CityState): boolean {
  return Math.max(city.map.width, city.map.height) + EXPANSION_STEP > MAX_BOARD_SIZE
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
 * filling the new frontier (the L-shaped region outside the old bounds) from the
 * shared `terrainAt(seed, x, y)` field. Existing tiles are copied verbatim (never
 * re-sampled) so nothing already on the board can change; the frontier samples the
 * same continuous world, so forests and the river flow across the seam. Sampling
 * consumes no RNG draws, so `rng` is returned unchanged.
 */
export function growMap(
  map: MapState,
  addW: number,
  addH: number,
  rng: RngState,
): { map: MapState; rng: RngState } {
  const width = map.width + addW
  const height = map.height + addH
  const tiles: string[] = new Array<string>(width * height)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isFrontier = x >= map.width || y >= map.height
      // Origin-preserving: old region copied verbatim; new band sampled from the field.
      tiles[toIndex(x, y, width)] = isFrontier
        ? terrainAt(rng.seed, x, y)
        : map.tiles[toIndex(x, y, map.width)]
    }
  }

  return { map: { width, height, tiles }, rng }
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
