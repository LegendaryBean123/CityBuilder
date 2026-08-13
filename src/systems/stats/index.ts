// Statistics & Event Backbone (M8, §3.16) — the narrow public surface the pipeline, the
// transient ring-buffer subscriber, selectors, and every downstream consumer (eras M10,
// achievements/rating/challenges M16, prestige) import from. Everything reads through here;
// nobody reaches into the aggregate's internal shape. It is a pure read-only subscriber over
// the event stream (D7) — it never mutates or reads back into the sim.

export { emptyStats, accrueEvents, accrueStats, hydrateStats } from './stats'
export { createRing, ringPush, ringItems, ringSize, ringLast, type RingBuffer } from './ringBuffer'
export {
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
  eraDuration,
  sessionSummary,
} from './queries'
export { trendData, type TrendData, type TrendSeries } from './trends'
