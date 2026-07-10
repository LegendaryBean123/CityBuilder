import { describe, it, expect } from 'vitest'
import { createRngState, nextFloat, nextInt } from './rng'

describe('seeded RNG', () => {
  it('starts at cursor 0 with an unsigned seed', () => {
    const s = createRngState(42)
    expect(s.cursor).toBe(0)
    expect(s.seed).toBe(42)
  })

  it('is a pure function of state — same state, same value', () => {
    const s = createRngState(7)
    expect(nextFloat(s).value).toBe(nextFloat(s).value)
  })

  it('advances the cursor without mutating the input state', () => {
    const s = createRngState(7)
    const next = nextFloat(s).state
    expect(s.cursor).toBe(0) // input untouched (immutable)
    expect(next.cursor).toBe(1)
  })

  it('produces an identical sequence for the same seed', () => {
    const draw = (seed: number, n: number): number[] => {
      let state = createRngState(seed)
      const out: number[] = []
      for (let i = 0; i < n; i++) {
        const r = nextFloat(state)
        out.push(r.value)
        state = r.state
      }
      return out
    }
    expect(draw(123, 8)).toEqual(draw(123, 8))
    expect(draw(123, 8)).not.toEqual(draw(124, 8))
  })

  it('draws floats in [0, 1)', () => {
    let state = createRngState(99)
    for (let i = 0; i < 200; i++) {
      const r = nextFloat(state)
      expect(r.value).toBeGreaterThanOrEqual(0)
      expect(r.value).toBeLessThan(1)
      state = r.state
    }
  })

  it('draws integers within the inclusive range', () => {
    let state = createRngState(5)
    for (let i = 0; i < 200; i++) {
      const r = nextInt(state, 1, 6)
      expect(r.value).toBeGreaterThanOrEqual(1)
      expect(r.value).toBeLessThanOrEqual(6)
      expect(Number.isInteger(r.value)).toBe(true)
      state = r.state
    }
  })
})
