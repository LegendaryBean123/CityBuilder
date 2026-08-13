// Storage forecast tests (M11): time-to-full / time-to-empty and every edge case around
// them. These are the numbers the ledger *predicts* with, so an off-by-one here would show
// the player a shortage that isn't coming — the forecast has to be exactly as trustworthy as
// the rate it is built from.

import { describe, it, expect } from 'vitest'
import { forecastStorage, cityLedger, RATE_EPSILON } from './storage'
import { makeCity } from '../../test/city'
import { registry, spatial } from '../../state/runtime'
import { FOOD, WOOD } from '../../content'

describe('forecastStorage', () => {
  it('predicts time-to-full while filling', () => {
    // 40 of 100, gaining 2/s → 60 short at 2/s = 30s.
    const f = forecastStorage(WOOD, 40, 100, 2)
    expect(f.state).toBe('filling')
    expect(f.secondsToFull).toBeCloseTo(30)
    expect(f.secondsToEmpty).toBeNull()
    expect(f.fillFraction).toBeCloseTo(0.4)
  })

  it('predicts time-to-empty while draining', () => {
    // 30 in stock, losing 1.5/s → 20s of runway.
    const f = forecastStorage(FOOD, 30, 100, -1.5)
    expect(f.state).toBe('draining')
    expect(f.secondsToEmpty).toBeCloseTo(20)
    expect(f.secondsToFull).toBeNull()
  })

  it('predicts nothing when the flows cancel out', () => {
    const f = forecastStorage(WOOD, 50, 100, 0)
    expect(f.state).toBe('steady')
    expect(f.secondsToFull).toBeNull()
    expect(f.secondsToEmpty).toBeNull()
  })

  it('treats a float-noise rate as flat rather than forecasting centuries', () => {
    // A balanced economy sums to ±1e-15, not exactly 0. Without the dead band this row
    // would advertise "~317h to full" and read as a bug to the player.
    const f = forecastStorage(WOOD, 50, 100, RATE_EPSILON / 10)
    expect(f.state).toBe('steady')
    expect(f.secondsToFull).toBeNull()
  })

  it('reports a full store as full, with nothing left to wait for', () => {
    const f = forecastStorage(WOOD, 100, 100, 5)
    expect(f.state).toBe('full')
    expect(f.secondsToFull).toBeNull()
    expect(f.fillFraction).toBe(1)
  })

  it('reports an exhausted store as empty even while demand continues', () => {
    const f = forecastStorage(FOOD, 0, 100, -2)
    expect(f.state).toBe('empty')
    expect(f.secondsToEmpty).toBeNull()
  })

  it('a full store that is draining is draining, not full', () => {
    // Order matters: the rate decides the direction; full/empty are only terminal states.
    const f = forecastStorage(FOOD, 100, 100, -4)
    expect(f.state).toBe('draining')
    expect(f.secondsToEmpty).toBeCloseTo(25)
  })

  it('handles an uncapped resource without dividing by zero', () => {
    const f = forecastStorage(WOOD, 10, 0, 1)
    expect(f.fillFraction).toBe(0)
    expect(Number.isFinite(f.secondsToFull ?? 0)).toBe(true)
  })

  it('clamps the fill fraction when a store somehow exceeds its cap', () => {
    expect(forecastStorage(WOOD, 150, 100, 0).fillFraction).toBe(1)
  })
})

describe('cityLedger', () => {
  it('returns one row per registered resource, in content order (data-driven)', () => {
    const ledger = cityLedger(makeCity({}, registry), registry, spatial)
    expect(ledger.map((r) => r.resourceId)).toEqual(registry.allResources().map((d) => d.id))
  })

  it('reads its net rate from the same source the HUD does', () => {
    // No producers: every rate is 0 and every row is steady — the ledger reports the
    // economy, it does not invent one.
    const city = makeCity({ resources: { [WOOD]: { amount: 10, cap: 100 } } }, registry)
    const ledger = cityLedger(city, registry, spatial)
    const wood = ledger.find((r) => r.resourceId === WOOD)
    expect(wood?.amount).toBe(10)
    expect(wood?.netRate).toBe(0)
    expect(wood?.state).toBe('steady')
  })

  it('defaults a resource the city has never held to an empty row', () => {
    const row = cityLedger(makeCity({}, registry), registry, spatial)[0]
    expect(row.amount).toBe(0)
    expect(row.state).toBe('empty')
  })
})
