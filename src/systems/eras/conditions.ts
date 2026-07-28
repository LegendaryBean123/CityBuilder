// Advancement conditions (M10, D26): the bridge between the era gate and the M8 statistics
// backbone. Every condition kind is a thin adapter onto a `systems/stats/queries` function —
// this file contains *no* aggregate-shape knowledge and *no* live-simulation reads, which is
// precisely the milestone requirement ("gates are queries over the statistics layer, not
// hardcoded progression logic inspecting arbitrary pieces of state").
//
// Why that discipline earns its keep, concretely:
//   • Determinism — the aggregate is a pure fold of the tick's event stream (D24), so identical
//     seed + intents ⇒ identical stats ⇒ identical era progression, live or replayed.
//   • No re-locking — totals and peaks are monotonic, so a satisfied condition stays satisfied.
//     A famine can re-lock a building's *buy* button (D16's accepted cost); it can never take an
//     era back, which is what keeps the macro loop anxiety-free (Pillar 3/8).
//   • Extensibility — a new condition kind is a case here plus a query there; the era ladder,
//     the evaluator, the UI, and the save format are all untouched.
//
// Pure over `(condition, StatAggregates)`: no React, no clock, no randomness.

import type { EraCondition } from '../../types/content'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { StatAggregates } from '../../types/stats'
import { peakPopulation, totalGathered, totalProduced } from '../stats/queries'

/** Where a condition stands right now: the measured figure and the figure it needs to reach. */
export interface EraConditionProgress {
  /** The current value of the queried statistic. */
  readonly current: number
  /** The threshold it must reach. */
  readonly target: number
  readonly met: boolean
  /** A ready-to-show label ("Produce 250 Planks") — the era panel's checklist row. */
  readonly label: string
}

/**
 * The measured value behind a condition — the *only* function that touches statistics, so every
 * other era function (evaluation, progress, UI) is a consequence of this one mapping. Each arm is
 * a query call, never a field read: when the aggregate's internal shape changes, this file does
 * not.
 */
function measure(condition: EraCondition, stats: StatAggregates): number {
  switch (condition.kind) {
    case 'totalProduced':
      return totalProduced(stats, condition.resourceId)
    case 'totalGathered':
      return totalGathered(stats, condition.resourceId)
    case 'peakPopulation':
      return peakPopulation(stats)
    case 'buildingsPlaced':
      return stats.totals.buildingsPlaced
    case 'buildingsMoved':
      return stats.totals.buildingsMoved
    case 'landExpansions':
      return stats.totals.landExpansions
    case 'techsResearched':
      return stats.totals.techsResearched
    default: {
      // Exhaustiveness guard: a new condition kind must be measured here.
      const _never: never = condition
      return _never
    }
  }
}

/** A human-readable statement of what a condition asks for (Pillar 5 — never a blind gate). */
export function describeEraCondition(condition: EraCondition, registry: ContentRegistry): string {
  const resourceName = (id: string): string => registry.findResource(id)?.name ?? id
  switch (condition.kind) {
    case 'totalProduced':
      return `Produce ${condition.min} ${resourceName(condition.resourceId)}`
    case 'totalGathered':
      return `Gather ${condition.min} ${resourceName(condition.resourceId)} by hand`
    case 'peakPopulation':
      return `Reach a population of ${condition.min}`
    case 'buildingsPlaced':
      return `Place ${condition.min} buildings`
    case 'buildingsMoved':
      return `Rearrange ${condition.min} buildings`
    case 'landExpansions':
      return `Expand your land ${condition.min} times`
    case 'techsResearched':
      return `Research ${condition.min} technologies`
    default: {
      const _never: never = condition
      return _never
    }
  }
}

/** Whether a single condition is satisfied by the aggregate. */
export function meetsEraCondition(condition: EraCondition, stats: StatAggregates): boolean {
  return measure(condition, stats) >= condition.min
}

/** A condition's full progress row, for the era panel's checklist. */
export function eraConditionProgress(
  condition: EraCondition,
  stats: StatAggregates,
  registry: ContentRegistry,
): EraConditionProgress {
  const current = measure(condition, stats)
  return {
    current,
    target: condition.min,
    met: current >= condition.min,
    label: describeEraCondition(condition, registry),
  }
}

/** How many of a condition menu are satisfied — the numerator of GDD §55's "any N of M". */
export function metConditionCount(
  conditions: ReadonlyArray<EraCondition>,
  stats: StatAggregates,
): number {
  return conditions.reduce((n, c) => (meetsEraCondition(c, stats) ? n + 1 : n), 0)
}
