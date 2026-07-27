// The transient ring buffer (M8, D3) as a read-only bus subscriber: it must sample once per
// tick heartbeat, capture that tick's produced/consumed throughput, stay bounded, and reset
// cleanly. It never mutates game state — it only records onto its own store off the bus.

import { describe, it, expect, afterEach } from 'vitest'
import {
  RING_CAPACITY,
  resetStatistics,
  startStatistics,
  stopStatistics,
  useStatisticsRing,
} from './statistics'
import { ringItems, ringSize } from '../systems/stats'
import { bus } from './runtime'

afterEach(() => stopStatistics())

const samples = () => ringItems(useStatisticsRing.getState().samples)

describe('statistics ring buffer (D7 subscriber, transient)', () => {
  it('records one sample per tick heartbeat, summing that tick’s produced/consumed', () => {
    resetStatistics()
    startStatistics()
    // A tick's worth of flow events, then the heartbeat that flushes the sample.
    bus.emitAll([
      { type: 'resourceProduced', resourceId: 'wood', amount: 3 },
      { type: 'resourceProduced', resourceId: 'planks', amount: 2 },
      { type: 'resourceConsumed', resourceId: 'wood', amount: 1 },
      { type: 'tick', tick: 1, population: 7 },
    ])

    const s = samples()
    expect(s).toHaveLength(1)
    expect(s[0].tick).toBe(1)
    expect(s[0].population).toBe(7) // taken from the heartbeat
    expect(s[0].produced).toBe(5)
    expect(s[0].consumed).toBe(1)
  })

  it('resets per-tick accumulators after each flush (no leakage across ticks)', () => {
    resetStatistics()
    startStatistics()
    bus.emitAll([
      { type: 'resourceProduced', resourceId: 'wood', amount: 4 },
      { type: 'tick', tick: 1, population: 3 },
    ])
    bus.emitAll([{ type: 'tick', tick: 2, population: 3 }]) // a quiet tick — no production this time

    const s = samples()
    expect(s).toHaveLength(2)
    expect(s[0].produced).toBe(4)
    expect(s[1].produced).toBe(0) // accumulator was reset, not carried over
  })

  it('stays bounded at capacity, discarding the oldest samples', () => {
    resetStatistics()
    startStatistics()
    for (let t = 1; t <= RING_CAPACITY + 50; t++)
      bus.emitAll([{ type: 'tick', tick: t, population: 3 }])

    const s = samples()
    expect(ringSize(useStatisticsRing.getState().samples)).toBe(RING_CAPACITY)
    expect(s[0].tick).toBe(51) // first 50 fell off the front
    expect(s[s.length - 1].tick).toBe(RING_CAPACITY + 50)
  })

  it('does not sample on a dt=0 dispatch (no tick heartbeat)', () => {
    resetStatistics()
    startStatistics()
    // Intent-style events arrive but no `tick` — nothing should be recorded.
    bus.emitAll([
      { type: 'buildingPlaced', defId: 'x', entityId: 'e', x: 0, y: 0 },
      { type: 'resourceGathered', resourceId: 'wood', amount: 1 },
    ])
    expect(samples()).toHaveLength(0)
  })

  it('stops recording after teardown, and reset clears the ring', () => {
    resetStatistics()
    startStatistics()
    bus.emitAll([{ type: 'tick', tick: 1, population: 3 }])
    expect(samples()).toHaveLength(1)

    stopStatistics()
    bus.emitAll([{ type: 'tick', tick: 2, population: 3 }])
    expect(samples()).toHaveLength(1) // no new sample after stop

    resetStatistics()
    expect(samples()).toHaveLength(0)
  })
})
