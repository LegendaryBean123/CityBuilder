// Seeded deterministic RNG (D2). The sim must never call Math.random(); all
// randomness is drawn from here, seeded from saved state, so the same seed
// reproduces the same sequence (and offline replay matches live play exactly).
//
// The generator is *pure*: drawing a value returns the value plus the advanced
// RNG state. State (seed + cursor) lives in the game tree and is saved, so a
// reloaded city continues the exact sequence it was on.
//
// Algorithm: a splitmix32-style hash of (seed + cursor). Making each draw a pure
// function of the cursor (rather than an evolving internal register) is what lets
// the state be a tiny serializable {seed, cursor} and still be fully reproducible.

import type { RngState } from '../../types/state'

export function createRngState(seed: number): RngState {
  // Force an unsigned 32-bit seed so serialization/rehydration is exact.
  return { seed: seed >>> 0, cursor: 0 }
}

/**
 * Mix a 32-bit integer to a well-distributed 32-bit integer (splitmix32 finalizer).
 * Exported as the project's one audited uint32 hash: the seeded RNG draws from it, and
 * the coordinate-based terrain noise (`engine/noise`) hashes lattice points with it, so
 * both share the same avalanche without a second bespoke mixer.
 */
export function mix32(n: number): number {
  let z = n >>> 0
  z = (z ^ (z >>> 16)) >>> 0
  z = Math.imul(z, 0x21f0aaad) >>> 0
  z = (z ^ (z >>> 15)) >>> 0
  z = Math.imul(z, 0x735a2d97) >>> 0
  z = (z ^ (z >>> 15)) >>> 0
  return z >>> 0
}

/**
 * Draw a float in [0, 1). Returns the value and the next RNG state — the caller
 * threads the new state back into the game tree (immutably).
 */
export function nextFloat(state: RngState): { value: number; state: RngState } {
  const raw = mix32((state.seed + state.cursor) >>> 0)
  return {
    value: raw / 0x100000000, // divide by 2^32 → [0, 1)
    state: { seed: state.seed, cursor: state.cursor + 1 },
  }
}

/**
 * Draw an integer in [min, max] inclusive (max >= min).
 */
export function nextInt(
  state: RngState,
  min: number,
  max: number,
): { value: number; state: RngState } {
  const { value, state: next } = nextFloat(state)
  const span = max - min + 1
  return { value: min + Math.floor(value * span), state: next }
}
