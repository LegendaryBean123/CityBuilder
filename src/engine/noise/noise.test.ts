import { describe, it, expect } from 'vitest'
import { fbm2D, valueNoise2D, latticeValue } from './noise'

describe('value noise (deterministic substrate)', () => {
  it('is a pure function of (seed, x, y): same inputs → identical output, no state', () => {
    // Called twice, interleaved with unrelated samples, to prove there is no hidden
    // cursor/state — the value can only depend on its arguments.
    const a = valueNoise2D(1234, 3.5, 6.25)
    valueNoise2D(999, 0, 0)
    fbm2D(42, 1, 1)
    const b = valueNoise2D(1234, 3.5, 6.25)
    expect(b).toBe(a)
  })

  it('stays within [0, 1) for both valueNoise2D and fbm2D across a grid of samples', () => {
    for (const seed of [0, 1, 42, 0x5eed, 0xffffffff]) {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const v = valueNoise2D(seed, x * 0.3, y * 0.3)
          const f = fbm2D(seed, x, y)
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v).toBeLessThan(1)
          expect(f).toBeGreaterThanOrEqual(0)
          expect(f).toBeLessThan(1)
        }
      }
    }
  })

  it('is spatially continuous: adjacent sub-tile samples change only gently', () => {
    // The whole point vs. white noise — neighbouring points are correlated, which is
    // what makes terrain organic instead of speckled. A tiny step must move the value
    // by much less than the full [0,1) range.
    const seed = 7
    let maxJump = 0
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const here = valueNoise2D(seed, x * 0.1, y * 0.1)
        const right = valueNoise2D(seed, (x + 1) * 0.1, y * 0.1)
        maxJump = Math.max(maxJump, Math.abs(right - here))
      }
    }
    expect(maxJump).toBeLessThan(0.3)
  })

  it('different seeds decorrelate: the fields are not identical', () => {
    const sampleField = (seed: number): number[] => {
      const out: number[] = []
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out.push(fbm2D(seed, x, y))
      return out
    }
    expect(sampleField(1)).not.toEqual(sampleField(2))
  })

  it('latticeValue is exact and reproducible at integer points', () => {
    expect(latticeValue(1234, 5, 9)).toBe(latticeValue(1234, 5, 9))
    expect(latticeValue(1234, 5, 9)).not.toBe(latticeValue(1234, 6, 9))
  })
})
