// The query API (M8, §3.16): the read layer downstream systems depend on. These assert each
// query returns the right value over a known aggregate, including the session-summary builder
// (which must derive entirely from the aggregate).

import { describe, it, expect } from 'vitest'
import { emptyStats, accrueEvents } from './stats'
import {
  totalProduced,
  totalConsumed,
  totalGathered,
  netResource,
  peakPopulation,
  peakProductionPerTick,
  averageProductionRate,
  averageConsumptionRate,
  productionEfficiency,
  durationSeconds,
  sessionSummary,
} from './queries'
import type { SimEvent } from '../../types/events'
import type { StatAggregates } from '../../types/stats'
import { WOOD, PLANKS } from '../../content'

/** Build an aggregate by folding `events` once per tick for `ticks` ticks. */
function build(ticks: number, perTick: SimEvent[]): StatAggregates {
  let s = emptyStats()
  for (let i = 0; i < ticks; i++) s = accrueEvents(s, perTick, 1)
  return s
}

describe('totals queries', () => {
  const s = build(1, [
    { type: 'resourceProduced', resourceId: WOOD, amount: 4 },
    { type: 'resourceProduced', resourceId: PLANKS, amount: 1 },
    { type: 'resourceConsumed', resourceId: WOOD, amount: 2 },
    { type: 'resourceGathered', resourceId: WOOD, amount: 3 },
  ])

  it('totalProduced: one resource or the grand total', () => {
    expect(totalProduced(s, WOOD)).toBe(4)
    expect(totalProduced(s, PLANKS)).toBe(1)
    expect(totalProduced(s)).toBe(5) // grand total
    expect(totalProduced(s, 'missing')).toBe(0)
  })

  it('totalConsumed / totalGathered', () => {
    expect(totalConsumed(s, WOOD)).toBe(2)
    expect(totalGathered(s, WOOD)).toBe(3)
    expect(totalConsumed(s)).toBe(2)
  })

  it('netResource = produced + gathered − consumed', () => {
    expect(netResource(s, WOOD)).toBe(4 + 3 - 2)
    expect(netResource(s, PLANKS)).toBe(1)
  })
})

describe('peaks queries', () => {
  const s = build(1, [
    { type: 'populationChanged', delta: 1, population: 12 },
    { type: 'resourceProduced', resourceId: WOOD, amount: 4 },
    { type: 'resourceProduced', resourceId: PLANKS, amount: 3 },
  ])
  it('peakPopulation / peakProductionPerTick', () => {
    expect(peakPopulation(s)).toBe(12)
    expect(peakProductionPerTick(s)).toBe(7)
  })
})

describe('rate & efficiency queries', () => {
  // 10 ticks, each producing 5 wood + 5 planks and consuming 2 wood.
  const s = build(10, [
    { type: 'resourceProduced', resourceId: WOOD, amount: 5 },
    { type: 'resourceProduced', resourceId: PLANKS, amount: 5 },
    { type: 'resourceConsumed', resourceId: WOOD, amount: 2 },
  ])

  it('durationSeconds equals tick count', () => {
    expect(durationSeconds(s)).toBe(10)
  })

  it('averageProductionRate = total / ticks', () => {
    expect(averageProductionRate(s, WOOD)).toBe(5)
    expect(averageProductionRate(s)).toBe(10) // (50 + 50) / 10
  })

  it('averageConsumptionRate = total / ticks', () => {
    expect(averageConsumptionRate(s, WOOD)).toBe(2)
  })

  it('productionEfficiency = avg / peak (1.0 for a perfectly steady run)', () => {
    // Every tick produced the same 10, so average == peak == 10 → efficiency 1.
    expect(productionEfficiency(s)).toBe(1)
  })

  it('productionEfficiency < 1 when a spike beats the average', () => {
    let spiky = build(9, [{ type: 'resourceProduced', resourceId: WOOD, amount: 1 }])
    spiky = accrueEvents(spiky, [{ type: 'resourceProduced', resourceId: WOOD, amount: 100 }], 1)
    // avg = (9 + 100)/10 = 10.9, peak = 100 → efficiency ≈ 0.109
    expect(productionEfficiency(spiky)).toBeCloseTo(10.9 / 100, 5)
  })

  it('rates are 0 on a fresh aggregate (no divide-by-zero)', () => {
    const fresh = emptyStats()
    expect(averageProductionRate(fresh)).toBe(0)
    expect(productionEfficiency(fresh)).toBe(0)
  })
})

describe('sessionSummary (derives entirely from the aggregate)', () => {
  const s = build(4, [
    { type: 'resourceProduced', resourceId: WOOD, amount: 5 },
    { type: 'resourceConsumed', resourceId: WOOD, amount: 1 },
    { type: 'resourceGathered', resourceId: WOOD, amount: 2 },
  ])
  const withEvents = accrueEvents(
    s,
    [
      { type: 'buildingPlaced', defId: 'x', entityId: 'e1', x: 0, y: 0 },
      { type: 'buildingMoved', entityId: 'e1', x: 1, y: 0 },
      { type: 'populationChanged', delta: 1, population: 6 },
    ],
    0, // a dt=0 dispatch: counts events, not a tick
  )

  it('summarises duration, totals, peaks, and counts', () => {
    const summary = sessionSummary(withEvents)
    expect(summary.durationSeconds).toBe(4)
    expect(summary.totalProduced).toBe(20) // 5 × 4
    expect(summary.totalConsumed).toBe(4)
    expect(summary.totalGathered).toBe(8)
    expect(summary.producedByResource).toEqual({ [WOOD]: 20 })
    expect(summary.buildingsBuilt).toBe(1)
    expect(summary.rearrangements).toBe(1)
    expect(summary.peakPopulation).toBe(6)
    expect(summary.births).toBe(1)
    expect(summary.averageProducedPerTick).toBe(5)
  })

  it('is a pure function of the aggregate — same aggregate ⇒ identical summary', () => {
    expect(sessionSummary(withEvents)).toEqual(sessionSummary(withEvents))
  })
})
