// Trend-series tests (M11): the Manage graphs must plot exactly what M8's ring buffer holds —
// no smoothing, no invented points, no second history store. These also pin the empty state,
// which is what a player sees for the first second of every session.

import { describe, it, expect } from 'vitest'
import { trendData } from './trends'
import { createRing, ringItems, ringPush } from './ringBuffer'
import type { StatSample } from '../../types/stats'

const sample = (
  tick: number,
  population: number,
  produced: number,
  consumed: number,
): StatSample => ({
  tick,
  population,
  produced,
  consumed,
})

describe('trendData', () => {
  it('plots the samples in ring order, oldest → newest', () => {
    const samples = [sample(1, 3, 2, 1), sample(2, 4, 5, 1), sample(3, 4, 3, 2)]
    const data = trendData(samples)
    expect(data.population.points).toEqual([3, 4, 4])
    expect(data.produced.points).toEqual([2, 5, 3])
    expect(data.consumed.points).toEqual([1, 1, 2])
  })

  it('reports the newest value and the bounds a chart needs to scale', () => {
    const data = trendData([sample(1, 3, 2, 0), sample(2, 9, 5, 0), sample(3, 6, 1, 0)])
    expect(data.population.latest).toBe(6)
    expect(data.population.min).toBe(3)
    expect(data.population.max).toBe(9)
  })

  it('derives its span from the samples, not a clock (1 tick == 1s, D1)', () => {
    const data = trendData([sample(1, 1, 0, 0), sample(2, 1, 0, 0)])
    expect(data.sampleCount).toBe(2)
    expect(data.spanSeconds).toBe(2)
  })

  it('has a well-formed empty state before the first tick', () => {
    const data = trendData([])
    expect(data.sampleCount).toBe(0)
    expect(data.population.points).toEqual([])
    expect(data.population.latest).toBe(0)
    expect(data.population.max).toBe(0)
  })

  it('reads the real ring buffer, and stays bounded by it', () => {
    // The graph window *is* the ring's capacity — there is no separate retention policy to
    // drift out of step with D3's bound.
    let ring = createRing<StatSample>(3)
    for (let t = 1; t <= 5; t++) ring = ringPush(ring, sample(t, t, t, 0))
    const data = trendData(ringItems(ring))
    expect(data.sampleCount).toBe(3)
    expect(data.population.points).toEqual([3, 4, 5]) // the two oldest were dropped
  })
})
