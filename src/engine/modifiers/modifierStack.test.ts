import { describe, it, expect } from 'vitest'
import { applyModifiers, type Modifier } from './modifierStack'

describe('modifier stack (D4: additive within a type, multiplicative across)', () => {
  it('returns the base when there are no modifiers (M1 case)', () => {
    expect(applyModifiers(100, [])).toBe(100)
  })

  it('adds flat modifiers to the base before multiplying', () => {
    const mods: Modifier[] = [{ type: 'bonus', op: 'flat', value: 10 }]
    expect(applyModifiers(100, mods)).toBe(110)
  })

  it('sums percents of the same type (additive within a type)', () => {
    const mods: Modifier[] = [
      { type: 'adjacency', op: 'percent', value: 0.2 },
      { type: 'adjacency', op: 'percent', value: 0.2 },
    ]
    expect(applyModifiers(100, mods)).toBeCloseTo(140) // 100 × (1 + 0.4)
  })

  it('multiplies factors across different types', () => {
    const mods: Modifier[] = [
      { type: 'adjacency', op: 'percent', value: 0.2 },
      { type: 'tech', op: 'percent', value: 0.5 },
    ]
    expect(applyModifiers(100, mods)).toBeCloseTo(180) // 100 × 1.2 × 1.5
  })

  it('applies flat first, then per-type multipliers', () => {
    const mods: Modifier[] = [
      { type: 'bonus', op: 'flat', value: 50 },
      { type: 'adjacency', op: 'percent', value: 0.2 },
    ]
    expect(applyModifiers(100, mods)).toBeCloseTo(180) // (100 + 50) × 1.2
  })

  it('is order-independent within a type', () => {
    const a: Modifier[] = [
      { type: 'adjacency', op: 'percent', value: 0.1 },
      { type: 'adjacency', op: 'percent', value: 0.3 },
    ]
    const b: Modifier[] = [
      { type: 'adjacency', op: 'percent', value: 0.3 },
      { type: 'adjacency', op: 'percent', value: 0.1 },
    ]
    expect(applyModifiers(100, a)).toBe(applyModifiers(100, b))
  })
})
