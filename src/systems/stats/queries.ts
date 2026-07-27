// The statistics query API (M8, §3.16): the expressive read layer every downstream system
// depends on, so eras/achievements/rating/challenges/summaries ask questions instead of
// reaching into the raw aggregate shape. Pure functions over a `StatAggregates` (per-run or
// lifetime — the caller picks which copy to pass), plus the session-summary builder.
//
// Keeping this the *only* sanctioned reader means the aggregate's internal shape can change
// (new fields, reorganisation) without touching consumers — they move with these functions.

import type { StatAggregates, ResourceTotals, SessionSummary } from '../../types/stats'

/** Sum every value in a per-resource total map (e.g. grand total produced across resources). */
function sumTotals(totals: ResourceTotals): number {
  let sum = 0
  for (const key of Object.keys(totals)) sum += totals[key] ?? 0
  return sum
}

// ── Totals ───────────────────────────────────────────────────────────────────

/** Total produced — for one resource id, or the grand total across all resources when omitted. */
export function totalProduced(stats: StatAggregates, resourceId?: string): number {
  return resourceId === undefined
    ? sumTotals(stats.totals.produced)
    : (stats.totals.produced[resourceId] ?? 0)
}

/** Total consumed — one resource, or the grand total when omitted. */
export function totalConsumed(stats: StatAggregates, resourceId?: string): number {
  return resourceId === undefined
    ? sumTotals(stats.totals.consumed)
    : (stats.totals.consumed[resourceId] ?? 0)
}

/** Total gathered by hand — one resource, or the grand total when omitted. */
export function totalGathered(stats: StatAggregates, resourceId?: string): number {
  return resourceId === undefined
    ? sumTotals(stats.totals.gathered)
    : (stats.totals.gathered[resourceId] ?? 0)
}

/**
 * Net amount of a resource the economy has moved into existence: produced + gathered − consumed.
 * A negative value means the run has consumed more of it than it made (a chain running at a
 * deficit off starting stock).
 */
export function netResource(stats: StatAggregates, resourceId: string): number {
  return (
    (stats.totals.produced[resourceId] ?? 0) +
    (stats.totals.gathered[resourceId] ?? 0) -
    (stats.totals.consumed[resourceId] ?? 0)
  )
}

// ── Peaks ────────────────────────────────────────────────────────────────────

export function peakPopulation(stats: StatAggregates): number {
  return stats.peaks.population
}

/** The highest single-tick production throughput seen (sum across resources). */
export function peakProductionPerTick(stats: StatAggregates): number {
  return stats.peaks.producedPerTick
}

// ── Rates & efficiency (per sim-second == per tick) ────────────────────────────

/** Average produced-per-tick over the aggregate's lifetime; a resource id narrows it. 0 at t=0. */
export function averageProductionRate(stats: StatAggregates, resourceId?: string): number {
  if (stats.ticks <= 0) return 0
  return totalProduced(stats, resourceId) / stats.ticks
}

/** Average consumed-per-tick over the aggregate's lifetime; a resource id narrows it. 0 at t=0. */
export function averageConsumptionRate(stats: StatAggregates, resourceId?: string): number {
  if (stats.ticks <= 0) return 0
  return totalConsumed(stats, resourceId) / stats.ticks
}

/**
 * Throughput efficiency in [0, 1]: how close average production ran to its best single tick.
 * `avgProducedPerTick / peakProducedPerTick`. 1 means the run held its peak throughput
 * throughout; low means the peak was a brief spike. A grounded, event-only proxy for "how
 * efficiently was the city producing over time" (finer staffing-utilisation efficiency, GDD
 * §71, arrives additively once the ring samples staffing). 0 when nothing has been produced.
 */
export function productionEfficiency(stats: StatAggregates): number {
  const peak = stats.peaks.producedPerTick
  if (peak <= 0 || stats.ticks <= 0) return 0
  return averageProductionRate(stats) / peak
}

// ── Timing ─────────────────────────────────────────────────────────────────

/** Play duration the aggregate covers, in sim-seconds (1 tick == 1s). */
export function durationSeconds(stats: StatAggregates): number {
  return stats.ticks
}

/** Sim-ticks spent in a given era (0 if none recorded). Populated once eras land (M10). */
export function eraDuration(stats: StatAggregates, eraId: string): number {
  return stats.eraTicks[eraId] ?? 0
}

// ── Summary ──────────────────────────────────────────────────────────────────

/**
 * Build a basic session / end-of-run summary (M8 deliverable). Derived *entirely* from the
 * aggregate — pass `CityState.stats` for the run or `MetaState.stats` for lifetime — with no
 * live-state or ring-buffer read, so it is reproducible and identical under replay.
 */
export function sessionSummary(stats: StatAggregates): SessionSummary {
  return {
    durationSeconds: stats.ticks,
    totalProduced: totalProduced(stats),
    totalConsumed: totalConsumed(stats),
    totalGathered: totalGathered(stats),
    producedByResource: stats.totals.produced,
    buildingsBuilt: stats.totals.buildingsPlaced,
    rearrangements: stats.totals.buildingsMoved,
    peakPopulation: stats.peaks.population,
    peakProductionPerTick: stats.peaks.producedPerTick,
    births: stats.totals.births,
    deaths: stats.totals.deaths,
    averageProducedPerTick: averageProductionRate(stats),
  }
}
