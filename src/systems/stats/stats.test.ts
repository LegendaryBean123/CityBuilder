// The statistics aggregator (M8, §3.16): the reducer must fold each event kind into the
// right total/peak, count whole ticks by dt, preserve identity on empty ticks, and hydrate
// tolerantly. These are unit tests over the pure reducer — no pipeline, no bus.

import { describe, it, expect } from 'vitest'
import { emptyStats, accrueEvents, hydrateStats } from './stats'
import type { SimEvent } from '../../types/events'
import { WOOD, PLANKS, STONE, FOOD } from '../../content'

/** Fold a list of events onto a fresh aggregate as a single dt=1 tick. */
const fold = (events: SimEvent[], dt = 1) => accrueEvents(emptyStats(), events, dt)

describe('aggregate totals (event → total)', () => {
  it('sums produced per resource', () => {
    const s = fold([
      { type: 'resourceProduced', resourceId: PLANKS, amount: 3 },
      { type: 'resourceProduced', resourceId: PLANKS, amount: 2 },
      { type: 'resourceProduced', resourceId: WOOD, amount: 10 },
    ])
    expect(s.totals.produced).toEqual({ [PLANKS]: 5, [WOOD]: 10 })
  })

  it('sums consumed per resource (recipe inputs + food)', () => {
    const s = fold([
      { type: 'resourceConsumed', resourceId: WOOD, amount: 2 },
      { type: 'resourceConsumed', resourceId: STONE, amount: 1 },
      { type: 'resourceConsumed', resourceId: FOOD, amount: 0.5 },
    ])
    expect(s.totals.consumed).toEqual({ [WOOD]: 2, [STONE]: 1, [FOOD]: 0.5 })
  })

  it('sums gathered-by-hand', () => {
    const s = fold([
      { type: 'resourceGathered', resourceId: WOOD, amount: 1 },
      { type: 'resourceGathered', resourceId: WOOD, amount: 1 },
    ])
    expect(s.totals.gathered).toEqual({ [WOOD]: 2 })
  })

  it('counts building lifecycle events', () => {
    const s = fold([
      { type: 'buildingBought', defId: 'x' },
      { type: 'buildingPlaced', defId: 'x', entityId: 'e1', x: 0, y: 0 },
      { type: 'buildingPlaced', defId: 'x', entityId: 'e2', x: 1, y: 0 },
      { type: 'buildingMoved', entityId: 'e1', x: 2, y: 0 },
      { type: 'buildingRemoved', entityId: 'e2' },
      { type: 'landExpanded', width: 9, height: 9 },
    ])
    expect(s.totals.buildingsBought).toBe(1)
    expect(s.totals.buildingsPlaced).toBe(2)
    expect(s.totals.buildingsMoved).toBe(1) // the rearrangement signal
    expect(s.totals.buildingsRemoved).toBe(1)
    expect(s.totals.landExpansions).toBe(1)
  })

  it('splits population changes into births and deaths', () => {
    const s = fold([
      { type: 'populationChanged', delta: 1, population: 4 },
      { type: 'populationChanged', delta: 1, population: 5 },
      { type: 'populationChanged', delta: -1, population: 4 },
    ])
    expect(s.totals.births).toBe(2)
    expect(s.totals.deaths).toBe(1)
  })

  it('splits worker assignment deltas, crediting multi-worker frees to unassigned', () => {
    const s = fold([
      { type: 'workerAssignmentChanged', entityId: 'e1', delta: 1 },
      { type: 'workerAssignmentChanged', entityId: 'e1', delta: 1 },
      { type: 'workerAssignmentChanged', entityId: 'e1', delta: -3 }, // removal frees three at once
    ])
    expect(s.totals.workersAssigned).toBe(2)
    expect(s.totals.workersUnassigned).toBe(3)
  })
})

describe('peaks (high-water marks)', () => {
  it('tracks peak population and never lowers it', () => {
    let s = fold([{ type: 'populationChanged', delta: 1, population: 9 }])
    expect(s.peaks.population).toBe(9)
    // A later decline to 4 must NOT lower the recorded peak.
    s = accrueEvents(s, [{ type: 'populationChanged', delta: -1, population: 4 }], 1)
    expect(s.peaks.population).toBe(9)
  })

  it('tracks peak single-tick production throughput', () => {
    let s = fold([
      { type: 'resourceProduced', resourceId: WOOD, amount: 4 },
      { type: 'resourceProduced', resourceId: PLANKS, amount: 2 },
    ])
    expect(s.peaks.producedPerTick).toBe(6) // 4 + 2 in one tick
    // A quieter tick can't lower the peak.
    s = accrueEvents(s, [{ type: 'resourceProduced', resourceId: WOOD, amount: 1 }], 1)
    expect(s.peaks.producedPerTick).toBe(6)
  })
})

describe('tick counting by dt', () => {
  it('counts a dt>0 tick', () => {
    const s = accrueEvents(emptyStats(), [], 1)
    expect(s.ticks).toBe(1)
  })

  it('does NOT count a dt=0 intent dispatch as a tick, but still records its event totals', () => {
    const s = accrueEvents(
      emptyStats(),
      [{ type: 'buildingPlaced', defId: 'x', entityId: 'e1', x: 0, y: 0 }],
      0,
    )
    expect(s.ticks).toBe(0) // no time advanced
    expect(s.totals.buildingsPlaced).toBe(1) // but the placement is counted immediately
  })

  it('ignores the tick heartbeat event for totals, but reads its population for the peak', () => {
    const s = fold([{ type: 'tick', tick: 1, population: 5 }])
    expect(s.ticks).toBe(1) // from dt, not the event
    expect(s.totals.buildingsPlaced).toBe(0)
    expect(s.peaks.population).toBe(5) // peak tracked from the heartbeat, even with no birth/death
  })
})

describe('identity preservation (structural sharing)', () => {
  it('returns the same aggregate for an empty dt=0 dispatch (no work recorded)', () => {
    const prev = emptyStats()
    expect(accrueEvents(prev, [], 0)).toBe(prev)
  })

  it('returns a new aggregate for a dt>0 tick (ticks advanced)', () => {
    const prev = emptyStats()
    expect(accrueEvents(prev, [], 1)).not.toBe(prev)
  })
})

describe('hydrateStats tolerance (§8.3 default-missing)', () => {
  it('defaults a pre-M8 save (no stats) to a zeroed aggregate', () => {
    expect(hydrateStats(undefined)).toEqual(emptyStats())
    expect(hydrateStats(null)).toEqual(emptyStats())
    expect(hydrateStats('garbage')).toEqual(emptyStats())
  })

  it('round-trips a well-formed aggregate through JSON', () => {
    const original = fold([
      { type: 'resourceProduced', resourceId: PLANKS, amount: 5 },
      { type: 'populationChanged', delta: 1, population: 7 },
    ])
    const revived = hydrateStats(JSON.parse(JSON.stringify(original)))
    expect(revived).toEqual(original)
  })

  it('fills missing sub-fields and drops non-numeric junk', () => {
    const revived = hydrateStats({
      ticks: 12,
      totals: { produced: { wood: 4, bad: 'x' } },
      peaks: { population: 9 },
    })
    expect(revived.ticks).toBe(12)
    expect(revived.totals.produced).toEqual({ wood: 4 }) // junk value dropped
    expect(revived.totals.consumed).toEqual({}) // missing → default
    expect(revived.peaks.population).toBe(9)
    expect(revived.peaks.producedPerTick).toBe(0) // missing → default
    expect(revived.totals.buildingsPlaced).toBe(0)
  })
})
