// Bottleneck classification & ranking tests (M11). These pin the semantics the Manage
// window's "issues only" filter and sort-by-bottleneck are built on: what counts as a
// problem, in what order problems deserve attention, and — the traceability requirement —
// that every figure comes from the same modifier stack production runs on, not a UI estimate.

import { describe, it, expect } from 'vitest'
import {
  buildingRows,
  issueCount,
  rankLedger,
  resourceIssue,
  sortBuildingRows,
  CAPPING_FRACTION,
} from './bottleneck'
import { forecastStorage, cityLedger } from '../economy/storage'
import { entityProduction } from '../production/production'
import { makeCity } from '../../test/city'
import { registry, spatial } from '../../state/runtime'
import { FOOD, PLANKS, STONE, WOOD } from '../../content'
import { FARM, HOUSE, LUMBER_CAMP, QUARRY, SAWMILL } from '../../content/buildings'
import type { CityState, EntityState } from '../../types/state'

const at = (id: string, defId: string, x: number, y: number, workers: number): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

/**
 * A city with one of every interesting health state:
 *   camp   — fully staffed and fed            → healthy
 *   farm   — placed but nobody working it     → unstaffed
 *   quarry — half its slots filled            → understaffed
 *   mill   — fully staffed, but no Wood banked → starved
 *   house  — not assignable, produces nothing  → excluded from the list entirely
 */
function mixedCity(): CityState {
  return makeCity(
    {
      map: { width: 4, height: 4, tiles: Array.from({ length: 16 }, () => 'grass') },
      entities: [
        at('e1', LUMBER_CAMP, 0, 0, 2),
        at('e2', FARM, 1, 0, 0),
        at('e3', QUARRY, 2, 0, 1),
        at('e4', SAWMILL, 3, 0, 2),
        at('e5', HOUSE, 0, 1, 0),
      ],
      resources: {
        [WOOD]: { amount: 0, cap: 1000 },
        [FOOD]: { amount: 50, cap: 500 },
        [STONE]: { amount: 10, cap: 1000 },
        [PLANKS]: { amount: 0, cap: 500 },
      },
      population: 5,
    },
    registry,
  )
}

describe('resourceIssue', () => {
  it('flags a draining resource as a deficit', () => {
    expect(resourceIssue(forecastStorage(FOOD, 50, 500, -1))).toBe('deficit')
  })

  it('flags a nearly-full resource that is still filling as wasting', () => {
    // Production above a cap is thrown away (the GDD storage brake) — that is the amber
    // "you are burning output" signal, and it only matters while the rate is positive.
    expect(resourceIssue(forecastStorage(WOOD, 990, 1000, 5))).toBe('wasting')
  })

  it('does not flag a full store that is no longer filling', () => {
    expect(resourceIssue(forecastStorage(WOOD, 1000, 1000, 0))).toBeNull()
  })

  it('does not flag a resource merely filling up below the capping threshold', () => {
    const below = CAPPING_FRACTION * 1000 - 1
    expect(resourceIssue(forecastStorage(WOOD, below, 1000, 5))).toBeNull()
  })

  it('is silent on a healthy, steady resource', () => {
    expect(resourceIssue(forecastStorage(STONE, 400, 1000, 0))).toBeNull()
  })
})

describe('rankLedger', () => {
  it('puts deficits first — soonest to run dry at the very top — then capping, then the rest', () => {
    const rows = [
      forecastStorage(STONE, 400, 1000, 0), // healthy
      forecastStorage(WOOD, 995, 1000, 3), // wasting
      forecastStorage(FOOD, 100, 500, -1), // deficit: 100s
      forecastStorage(PLANKS, 10, 500, -1), // deficit: 10s ← most urgent
    ]
    expect(rankLedger(rows).map((r) => r.resourceId)).toEqual([PLANKS, FOOD, WOOD, STONE])
  })

  it('leaves an all-healthy ledger in content order (stable, so the list does not churn)', () => {
    const ledger = cityLedger(makeCity({}, registry), registry, spatial)
    expect(rankLedger(ledger).map((r) => r.resourceId)).toEqual(ledger.map((r) => r.resourceId))
  })
})

describe('buildingRows', () => {
  it('classifies each building by health', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    const health = Object.fromEntries(rows.map((r) => [r.entityId, r.health]))
    expect(health).toEqual({
      e1: 'healthy',
      e2: 'unstaffed',
      e3: 'understaffed',
      e4: 'starved',
    })
  })

  it('excludes buildings that are neither assignable nor producing', () => {
    // A House has no work to give and no rate to report; it would be a row of dashes.
    const rows = buildingRows(mixedCity(), registry, spatial)
    expect(rows.some((r) => r.defId === HOUSE)).toBe(false)
  })

  it('counts only starved and unstaffed buildings as issues (understaffed is normal play)', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    const issues = rows.filter((r) => r.hasIssue).map((r) => r.entityId)
    expect(issues.sort()).toEqual(['e2', 'e4'])
  })

  it('names the missing input on a starved building', () => {
    const mill = buildingRows(mixedCity(), registry, spatial).find((r) => r.entityId === 'e4')
    expect(mill?.status.state).toBe('starved')
    expect(mill?.status.limitingResourceId).toBe(WOOD)
  })

  it('reports the output rate the modifier stack gives, not a UI recomputation', () => {
    const city = mixedCity()
    const camp = city.entities[0]
    const row = buildingRows(city, registry, spatial).find((r) => r.entityId === 'e1')
    const fromStack = entityProduction(camp, city, registry, spatial)
    expect(row?.output).toBeCloseTo(fromStack.reduce((s, o) => s + o.effective, 0))
  })

  it('measures throughput lost as fully-staffed potential minus current output', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    const farm = rows.find((r) => r.entityId === 'e2') // 0/2 workers, 1 Food/s rated
    const quarry = rows.find((r) => r.entityId === 'e3') // 1/2 workers
    // Staffing is linear to cap (P1), so an empty Farm forfeits its whole rating and a
    // half-staffed Quarry forfeits half of its.
    expect(farm?.throughputLost).toBeCloseTo(1)
    expect(farm?.efficiency).toBe(0)
    expect(quarry?.efficiency).toBeCloseTo(0.5)
    expect(quarry?.throughputLost).toBeCloseTo(quarry?.output ?? 0)
  })

  it('gives a fully staffed building no lost throughput and full efficiency', () => {
    const camp = buildingRows(mixedCity(), registry, spatial).find((r) => r.entityId === 'e1')
    expect(camp?.throughputLost).toBe(0)
    expect(camp?.efficiency).toBe(1)
  })
})

describe('sortBuildingRows', () => {
  it('bottleneck order is starved → unstaffed → understaffed → healthy', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    expect(sortBuildingRows(rows, 'bottleneck').map((r) => r.entityId)).toEqual([
      'e4',
      'e2',
      'e3',
      'e1',
    ])
  })

  it('breaks ties on how much output the problem is costing', () => {
    // Two unstaffed buildings: the Workshop-tier loss should outrank the smaller one.
    const city = makeCity(
      {
        map: { width: 4, height: 4, tiles: Array.from({ length: 16 }, () => 'grass') },
        entities: [at('small', FARM, 0, 0, 0), at('big', LUMBER_CAMP, 1, 0, 1)],
        resources: { [WOOD]: { amount: 100, cap: 1000 } },
        population: 4,
      },
      registry,
    )
    const rows = buildingRows(city, registry, spatial)
    const ordered = sortBuildingRows(rows, 'bottleneck')
    // The unstaffed Farm (loses 1/s) outranks the half-staffed Camp (loses 0.5/s).
    expect(ordered.map((r) => r.entityId)).toEqual(['small', 'big'])
  })

  it('sorts by output and by name when asked', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    const byOutput = sortBuildingRows(rows, 'output')
    expect(byOutput[0].output).toBeGreaterThanOrEqual(byOutput[byOutput.length - 1].output)
    const byName = sortBuildingRows(rows, 'name').map((r) => r.name)
    expect(byName).toEqual([...byName].sort((a, b) => a.localeCompare(b)))
  })

  it('does not mutate the input array', () => {
    const rows = buildingRows(mixedCity(), registry, spatial)
    const before = rows.map((r) => r.entityId)
    sortBuildingRows(rows, 'name')
    expect(rows.map((r) => r.entityId)).toEqual(before)
  })
})

describe('issueCount', () => {
  it('counts resource problems, building problems, and idle citizens with somewhere to go', () => {
    const city = mixedCity()
    const resourceIssues = cityLedger(city, registry, spatial).filter(
      (r) => resourceIssue(r) !== null,
    ).length
    const buildingIssues = buildingRows(city, registry, spatial).filter((r) => r.hasIssue).length
    // population 5, assigned 5 (2+0+1+2) → no idle citizens, so no idle-labour issue.
    expect(issueCount(city, registry, spatial)).toBe(resourceIssues + buildingIssues)
  })

  it('a healthy, fully-employed city has nothing to report', () => {
    const city = makeCity(
      {
        map: { width: 3, height: 3, tiles: Array.from({ length: 9 }, () => 'grass') },
        entities: [at('e1', FARM, 0, 0, 2)],
        resources: { [FOOD]: { amount: 100, cap: 500 } },
        population: 2,
      },
      registry,
    )
    expect(issueCount(city, registry, spatial)).toBe(0)
  })

  it('flags idle citizens standing next to open jobs', () => {
    const city = makeCity(
      {
        map: { width: 3, height: 3, tiles: Array.from({ length: 9 }, () => 'grass') },
        entities: [at('e1', FARM, 0, 0, 1)], // 1 of 2 slots filled
        resources: { [FOOD]: { amount: 100, cap: 500 } },
        population: 3, // 2 citizens with nothing to do
      },
      registry,
    )
    expect(issueCount(city, registry, spatial)).toBe(1)
  })
})
