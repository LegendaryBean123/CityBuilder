// Advancement conditions (M10): the statistics half of the era gate. These pin the two
// properties the design depends on — that every condition is measured from the M8 aggregate
// (never live state), and that conditions are *monotonic*, so progress toward an era can never
// be undone by a bad hour.

import { describe, it, expect } from 'vitest'
import { emptyStats, accrueEvents } from '../stats'
import { buildRegistry, WOOD, PLANKS } from '../../content'
import { meetsEraCondition, metConditionCount, eraConditionProgress } from './conditions'
import type { StatAggregates } from '../../types/stats'
import type { EraCondition } from '../../types/content'
import type { SimEvent } from '../../types/events'

const registry = buildRegistry()

/** Fold events into a fresh aggregate — the only way this suite builds stats, so the conditions
 *  are always read against a genuinely event-derived figure rather than a hand-written shape. */
function statsFrom(...events: SimEvent[]): StatAggregates {
  return accrueEvents(emptyStats(), events, 1)
}

const produced = (resourceId: string, amount: number): SimEvent => ({
  type: 'resourceProduced',
  resourceId,
  amount,
})

describe('condition measurement is a statistics query', () => {
  it('totalProduced reads the produced total for its resource', () => {
    const stats = statsFrom(produced(WOOD, 40), produced(PLANKS, 5))
    expect(meetsEraCondition({ kind: 'totalProduced', resourceId: WOOD, min: 40 }, stats)).toBe(
      true,
    )
    expect(meetsEraCondition({ kind: 'totalProduced', resourceId: WOOD, min: 41 }, stats)).toBe(
      false,
    )
    // Resources are counted separately — a Wood-rich run doesn't satisfy a Planks condition.
    expect(meetsEraCondition({ kind: 'totalProduced', resourceId: PLANKS, min: 40 }, stats)).toBe(
      false,
    )
  })

  it('totalGathered reads hand-gathering, not production', () => {
    const stats = statsFrom(produced(WOOD, 100))
    expect(meetsEraCondition({ kind: 'totalGathered', resourceId: WOOD, min: 1 }, stats)).toBe(
      false,
    )
    const gathered = accrueEvents(
      stats,
      [{ type: 'resourceGathered', resourceId: WOOD, amount: 10 }],
      1,
    )
    expect(meetsEraCondition({ kind: 'totalGathered', resourceId: WOOD, min: 10 }, gathered)).toBe(
      true,
    )
  })

  it('peakPopulation reads the high-water mark, not the current population', () => {
    let stats = statsFrom({ type: 'tick', tick: 1, population: 12 })
    stats = accrueEvents(stats, [{ type: 'tick', tick: 2, population: 3 }], 1) // famine
    expect(meetsEraCondition({ kind: 'peakPopulation', min: 12 }, stats)).toBe(true)
  })

  it('counts placements, rearrangements, expansions and techs from their own events', () => {
    const stats = statsFrom(
      { type: 'buildingPlaced', defId: 'x', entityId: 'e1', x: 0, y: 0 },
      { type: 'buildingMoved', entityId: 'e1', x: 1, y: 0 },
      { type: 'landExpanded', width: 9, height: 9 },
      { type: 'techUnlocked', techId: 't' },
    )
    expect(meetsEraCondition({ kind: 'buildingsPlaced', min: 1 }, stats)).toBe(true)
    expect(meetsEraCondition({ kind: 'buildingsMoved', min: 1 }, stats)).toBe(true)
    expect(meetsEraCondition({ kind: 'landExpansions', min: 1 }, stats)).toBe(true)
    expect(meetsEraCondition({ kind: 'techsResearched', min: 1 }, stats)).toBe(true)
    expect(meetsEraCondition({ kind: 'buildingsPlaced', min: 2 }, stats)).toBe(false)
  })
})

describe('conditions are monotonic (an era can never be un-earned)', () => {
  it('a satisfied condition stays satisfied however the city then fares', () => {
    const condition: EraCondition = { kind: 'totalProduced', resourceId: WOOD, min: 50 }
    let stats = statsFrom(produced(WOOD, 60))
    expect(meetsEraCondition(condition, stats)).toBe(true)

    // Burn the entire stockpile and lose the population: totals only ever rise, so the gate holds.
    stats = accrueEvents(
      stats,
      [
        { type: 'resourceConsumed', resourceId: WOOD, amount: 1000 },
        { type: 'populationChanged', delta: -10, population: 0 },
      ],
      1,
    )
    expect(meetsEraCondition(condition, stats)).toBe(true)
  })
})

describe('any-N-of-M accounting and progress rows', () => {
  const menu: EraCondition[] = [
    { kind: 'totalProduced', resourceId: WOOD, min: 100 },
    { kind: 'peakPopulation', min: 10 },
    { kind: 'buildingsMoved', min: 5 },
  ]

  it('counts how many of a menu are met', () => {
    const stats = statsFrom(produced(WOOD, 100), { type: 'tick', tick: 1, population: 10 })
    expect(metConditionCount(menu, stats)).toBe(2)
    expect(metConditionCount(menu, emptyStats())).toBe(0)
  })

  it('reports a progress row with the measured figure, target, and a readable label', () => {
    const row = eraConditionProgress(menu[0], statsFrom(produced(WOOD, 30)), registry)
    expect(row).toEqual({ current: 30, target: 100, met: false, label: 'Produce 100 Wood' })
  })
})
