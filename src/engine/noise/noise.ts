// Deterministic 2D value noise (§3.5) — the generic math substrate the terrain
// generator samples to grow *natural, continuous* features. No game rules, no
// state, no terrain semantics: it maps (seed, x, y) → a smooth field in [0, 1),
// nothing more. Kept in engine/ (a peer of rng.ts and grid.ts) because it is
// pure mathematics with a single named consumer (systems/placement's terrainAt).
//
// Why it exists: the old generator painted terrain with short random walks, so
// forests were hard-edged specks and "water" was a straight edge strip — both
// stopped abruptly, and worst of all they were re-rolled independently on the
// expansion frontier, so terrain visibly broke at the old board boundary. A field
// that is a *pure function of world coordinates* fixes that structurally: the same
// (x, y) always yields the same value, so an expanded board simply reveals more of
// one continuous field — forests and rivers flow straight across the seam.
//
// Determinism (D2): every value comes from `mix32`, the same splitmix32 finalizer
// the seeded RNG uses. There is no Math.random and no cursor here — sampling the
// field never advances RNG state, which is exactly what lets generation and
// expansion agree on shared coordinates.

import { mix32 } from '../rng/rng'

/** fBm shape knobs. Sensible tuning for a small (8–16 tile) board lives in DEFAULT_FBM. */
export interface FbmOptions {
  /** Number of summed octaves — more = finer detail. */
  readonly octaves: number
  /** Frequency multiplier between octaves (typically 2). */
  readonly lacunarity: number
  /** Amplitude multiplier between octaves (typically 0.5) — how much each finer octave counts. */
  readonly gain: number
  /** Base frequency in tile⁻¹: 1/wavelength of the coarsest octave. */
  readonly frequency: number
}

// [tuning] Calibrated for an 8–16 tile board: a coarse wavelength of ~3.5 tiles
// (frequency 0.28) makes 2–3 organic blobs on an 8-wide board, and three octaves
// add per-tile edge irregularity so features never look like smooth ovals.
export const DEFAULT_FBM: FbmOptions = {
  octaves: 3,
  lacunarity: 2,
  gain: 0.5,
  frequency: 0.28,
}

// Two large odd (Weyl-ish) constants used to fold the y coordinate and the seed into
// the lattice hash on independent axes, so noise(seed, x, y) decorrelates cleanly
// across x, y, and seed rather than showing axis-aligned streaks.
const Y_STRIDE = 0x9e3779b9 // ⌊2³²/φ⌋
const SEED_STRIDE = 0x85ebca6b

/**
 * Hash an integer lattice point to a value in [0, 1). Pure over (seed, xi, yi):
 * the same triple always returns the same value, and no RNG state is touched.
 */
export function latticeValue(seed: number, xi: number, yi: number): number {
  const h = mix32(
    (mix32((seed + Math.imul(SEED_STRIDE, 1)) >>> 0) +
      Math.imul(yi | 0, Y_STRIDE) +
      (xi | 0)) >>>
      0,
  )
  return h / 0x100000000 // → [0, 1), same convention as rng.nextFloat
}

/** Hermite smoothstep fade (3t² − 2t³) — softens the interpolation between lattice points. */
function fade(t: number): number {
  return t * t * (3 - 2 * t)
}

/**
 * Smooth 2D value noise in [0, 1): bilinear interpolation between the four integer
 * lattice points around (x, y), faded with smoothstep. Continuous in both axes, so
 * neighbouring tiles differ only gently — the source of organic, non-blocky features.
 */
export function valueNoise2D(seed: number, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = fade(x - x0)
  const fy = fade(y - y0)

  const v00 = latticeValue(seed, x0, y0)
  const v10 = latticeValue(seed, x0 + 1, y0)
  const v01 = latticeValue(seed, x0, y0 + 1)
  const v11 = latticeValue(seed, x0 + 1, y0 + 1)

  const top = v00 + (v10 - v00) * fx
  const bottom = v01 + (v11 - v01) * fx
  return top + (bottom - top) * fy
}

/**
 * Fractional Brownian motion: sum several octaves of `valueNoise2D` at rising
 * frequency and falling amplitude, normalized back into [0, 1). Layering octaves
 * gives large calm regions with crisp, natural edges — a single octave alone reads
 * as smooth blobs. Pure over (seed, x, y); no RNG state consumed.
 */
export function fbm2D(seed: number, x: number, y: number, opts: FbmOptions = DEFAULT_FBM): number {
  let freq = opts.frequency
  let amp = 1
  let sum = 0
  let ampSum = 0
  for (let o = 0; o < opts.octaves; o++) {
    sum += amp * valueNoise2D(seed, x * freq, y * freq)
    ampSum += amp
    freq *= opts.lacunarity
    amp *= opts.gain
  }
  return ampSum > 0 ? sum / ampSum : 0
}
