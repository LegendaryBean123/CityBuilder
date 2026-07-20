// Seeded procedural map generation (P2, §3.5). Terrain is a *pure function of
// world coordinates* — `terrainAt(seed, x, y)` — sampled from the deterministic
// noise field in engine/noise. Same seed ⇒ identical map, forever (a pinned
// playtest seed yields a comparable world; offline replay/tests are reproducible).
// There is no Math.random here and, unlike the old walk-based generator, sampling
// consumes no RNG draws — the returned RngState is unchanged.
//
// Why coordinate-based: the previous generator grew forests as tiny random walks
// (hard-edged specks) and laid "water" as a straight edge strip, and it re-rolled
// both independently on the expansion frontier — so terrain visibly *stopped* at
// the old board boundary. Because terrain is now one continuous field keyed on
// absolute (x, y), an expanded board simply reveals more of the same field:
// forests and the river flow straight across the seam (see land.ts `growMap`).
//
// The generator is content-authoring, not game logic: it *places* terrain ids, it
// never branches on them to change behaviour. It grows organic forest clumps (the
// Lumber Camp's adjacency payoff), scatters rock nodes (the Quarry's), and — on
// most maps — carves a meandering river (an unbuildable feature that shapes the
// board). All three are noise thresholds/paths, tuned to always leave ample grass.

import type { MapState, RngState } from '../../types/state'
import { fbm2D, valueNoise2D, type FbmOptions } from '../../engine/noise/noise'
import { toIndex } from '../../engine/spatial/grid'
import { FOREST, GRASS, ROCK, WATER } from '../../content/terrain'

// [tuning] Per-feature noise shape. A small 8×8 board spans only a couple of feature
// wavelengths, so a *low*-frequency field can sit entirely above the threshold for an
// unlucky seed (a board that's all forest). Moderately high frequencies keep coverage
// bounded and self-averaging across seeds while still producing contiguous clumps —
// not the single-tile speckle the old random walk gave. Forest and rock get their own
// frequency so they don't resonate.
const FOREST_FBM: FbmOptions = { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 0.55 }
const ROCK_FBM: FbmOptions = { octaves: 3, lacunarity: 2, gain: 0.5, frequency: 0.75 }

// [tuning] Board size for M2: small enough to reason about, big enough that
// placement has real choices. The *initial* board; land expansion (M4) grows it
// down-and-right from here, so this top-left region is always on the board — which
// is why the river is anchored to these constants (below), keeping it visible on a
// fresh 8×8 and seam-stable as the board grows.
export const BOARD_WIDTH = 8
export const BOARD_HEIGHT = 8

// [tuning] Independent seed offsets per feature so the forest, rock, and river
// fields don't correlate (otherwise rock would ring every forest, etc.). Added to
// the base seed before sampling; the exact values are arbitrary, only distinctness
// matters.
const FOREST_SEED_OFFSET = 0x000f0000
const ROCK_SEED_OFFSET = 0x00520000
const RIVER_SEED_OFFSET = 0x00a10000

// [tuning] Field thresholds. fBm clusters around 0.5, so a cut above it yields clumps
// well under half the board; combined with the frequencies above these keep forest
// ≈ 5–20% and rock ≈ 1–8% across seeds, always leaving grass the clear majority.
// Raising a threshold shrinks that feature; grass is simply "none of the above".
const FOREST_THRESHOLD = 0.7
const ROCK_THRESHOLD = 0.8

// [tuning] River shape. The centerline is a low-frequency 1-D meander so the river
// bends gently rather than zig-zagging. Anchored at the board's mid-line with a
// modest amplitude so it stays clear of the edges and always lands on a fresh 8×8.
const RIVER_PROBABILITY = 0.6 // ~75% of seeds get a river; the rest are landlocked (variety)
const RIVER_ANCHOR = BOARD_HEIGHT / 2 // mid-line of the initial board (== BOARD_WIDTH/2; square)
const RIVER_AMPLITUDE = 1.3 // max tiles the centerline strays from the anchor → stays in ~[3, 5]
const RIVER_FBM: FbmOptions = { octaves: 2, lacunarity: 2, gain: 0.5, frequency: 0.07 }

/** The river centerline position at parameter `t` (a column x for a horizontal river,
 *  a row y for a vertical one). A gentle noise meander around the fixed anchor. */
function riverCenter(seed: number, t: number): number {
  const wobble = fbm2D(seed + RIVER_SEED_OFFSET, t, 0, RIVER_FBM) * 2 - 1 // → [-1, 1)
  return RIVER_ANCHOR + RIVER_AMPLITUDE * wobble
}

/** Whether this seed has a river, and if so its orientation — both drawn from stable
 *  lattice samples so they're pure functions of the seed (no RNG draws). */
function riverPlan(seed: number): { present: boolean; horizontal: boolean } {
  const present = valueNoise2D(seed + RIVER_SEED_OFFSET, 0.5, 0.5) < RIVER_PROBABILITY
  const horizontal = valueNoise2D(seed + RIVER_SEED_OFFSET, 1.5, 0.5) < 0.5
  return { present, horizontal }
}

/** True if (x, y) is river. The river fills the rows (or columns) *between adjacent
 *  centerline samples*, which guarantees the water is always orthogonally connected —
 *  a steeper bend just widens locally instead of breaking into diagonal dots. */
function isRiver(seed: number, x: number, y: number): boolean {
  const plan = riverPlan(seed)
  if (!plan.present) return false
  if (plan.horizontal) {
    const c = Math.round(riverCenter(seed, x))
    const cPrev = Math.round(riverCenter(seed, x - 1))
    return y >= Math.min(c, cPrev) && y <= Math.max(c, cPrev)
  }
  const c = Math.round(riverCenter(seed, y))
  const cPrev = Math.round(riverCenter(seed, y - 1))
  return x >= Math.min(c, cPrev) && x <= Math.max(c, cPrev)
}

/**
 * The terrain at world coordinate (x, y) for a given seed — the single source of
 * truth shared by initial generation and land expansion, which is what makes
 * terrain continuous across the expansion seam. Precedence: WATER → FOREST → ROCK
 * → GRASS (the river cuts through everything; grass is the fallback). Pure: no RNG
 * state, no wall-clock, no Math.random.
 */
export function terrainAt(seed: number, x: number, y: number): string {
  if (isRiver(seed, x, y)) return WATER
  if (fbm2D(seed + FOREST_SEED_OFFSET, x, y, FOREST_FBM) > FOREST_THRESHOLD) return FOREST
  if (fbm2D(seed + ROCK_SEED_OFFSET, x, y, ROCK_FBM) > ROCK_THRESHOLD) return ROCK
  return GRASS
}

/**
 * Fill a `width`×`height` tile array from `terrainAt`, then apply a deterministic
 * playability net: if the region contains no forest at all, convert its single
 * highest-forest-field tile to forest. This can never loop and never fires on a
 * normal board — it only rescues a pathological seed so the Lumber Camp always has
 * a payoff. Pure over (seed, dims).
 */
function paintTerrain(seed: number, width: number, height: number): string[] {
  const tiles = new Array<string>(width * height)
  let hasForest = false
  let bestForest = -1
  let bestIndex = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = toIndex(x, y, width)
      const t = terrainAt(seed, x, y)
      tiles[i] = t
      if (t === FOREST) hasForest = true
      else if (t === GRASS) {
        // Track the grass tile closest to becoming forest, for the fallback below.
        const f = fbm2D(seed + FOREST_SEED_OFFSET, x, y, FOREST_FBM)
        if (f > bestForest) {
          bestForest = f
          bestIndex = i
        }
      }
    }
  }
  if (!hasForest) tiles[bestIndex] = FOREST
  return tiles
}

/**
 * Generate a board of `width`×`height`. Terrain is derived from `rng.seed`, so the
 * RNG is returned **unchanged** (cursor untouched) — sampling the field is not a
 * draw from the stream. Threading `rng` keeps the `{map, rng}` contract stable for
 * callers (createInitialState, land expansion, save-regeneration).
 */
export function generateMap(
  width: number,
  height: number,
  rng: RngState,
): { map: MapState; rng: RngState } {
  const tiles = paintTerrain(rng.seed, width, height)
  return { map: { width, height, tiles }, rng }
}
