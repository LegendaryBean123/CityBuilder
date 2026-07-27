// Ring buffer (D3): the transient half of the stats backbone must stay *bounded* — fixed
// memory, oldest discarded, deterministic insertion order. These are the guarantees every
// live-graph consumer relies on, so they are asserted directly.

import { describe, it, expect } from 'vitest'
import { createRing, ringPush, ringItems, ringSize, ringLast } from './ringBuffer'

describe('ring buffer bounds (D3)', () => {
  it('starts empty', () => {
    const ring = createRing<number>(3)
    expect(ringSize(ring)).toBe(0)
    expect(ringItems(ring)).toEqual([])
    expect(ringLast(ring)).toBeUndefined()
  })

  it('fills up to capacity in insertion order', () => {
    let ring = createRing<number>(3)
    ring = ringPush(ring, 1)
    ring = ringPush(ring, 2)
    ring = ringPush(ring, 3)
    expect(ringItems(ring)).toEqual([1, 2, 3])
    expect(ringSize(ring)).toBe(3)
    expect(ringLast(ring)).toBe(3)
  })

  it('never exceeds capacity — the oldest entry is discarded on overflow', () => {
    let ring = createRing<number>(3)
    for (const n of [1, 2, 3, 4, 5]) ring = ringPush(ring, n)
    // 1 and 2 fell off the front; the three newest remain, oldest → newest.
    expect(ringItems(ring)).toEqual([3, 4, 5])
    expect(ringSize(ring)).toBe(3)
    expect(ringLast(ring)).toBe(5)
  })

  it('stays bounded no matter how many are pushed (fixed memory)', () => {
    let ring = createRing<number>(10)
    for (let i = 0; i < 100_000; i++) ring = ringPush(ring, i)
    expect(ringSize(ring)).toBe(10)
    expect(ringItems(ring)).toEqual([
      99_990, 99_991, 99_992, 99_993, 99_994, 99_995, 99_996, 99_997, 99_998, 99_999,
    ])
  })

  it('is immutable — a push returns a new ring and leaves the input untouched', () => {
    const a = ringPush(createRing<number>(2), 1)
    const b = ringPush(a, 2)
    expect(a).not.toBe(b)
    expect(ringItems(a)).toEqual([1]) // a is unchanged by the second push
    expect(ringItems(b)).toEqual([1, 2])
  })

  it('capacity 1 keeps only the most recent item', () => {
    let ring = createRing<string>(1)
    ring = ringPush(ring, 'a')
    ring = ringPush(ring, 'b')
    expect(ringItems(ring)).toEqual(['b'])
  })

  it('rejects a non-positive capacity', () => {
    expect(() => createRing<number>(0)).toThrow()
    expect(() => createRing<number>(-1)).toThrow()
  })
})
