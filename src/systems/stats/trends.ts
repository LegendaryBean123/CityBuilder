// Trend series for the Manage window's graphs (M11) — a pure shaping of M8's transient ring
// buffer into plottable series.
//
// It deliberately adds no history of its own: the ring (D3) is the *only* recent-history store,
// bounded, never saved, and already fed by the read-only bus subscriber. This module just reads
// it. That constraint also decides what can be graphed — the ring samples population and
// whole-city produced/consumed throughput per tick, so those are the three series. Per-resource
// history would mean widening `StatSample`, which is a change to the statistics backbone rather
// than a dashboard feature, and is deliberately not made here.
//
// Pure over an array of samples: no React, no clock, no store access.

import type { StatSample } from '../../types/stats'

/** One plottable line: its values oldest → newest, plus the bounds a chart needs to scale. */
export interface TrendSeries {
  readonly label: string
  /** Sample values, oldest → newest. Empty before the first tick of the session. */
  readonly points: readonly number[]
  /** The newest value (0 when empty) — the headline figure beside the graph. */
  readonly latest: number
  readonly min: number
  readonly max: number
}

/** Everything the Trends section plots. */
export interface TrendData {
  /** How many samples are held (≤ the ring's capacity). */
  readonly sampleCount: number
  /** How much play time the window covers, in sim-seconds (1 tick == 1s). */
  readonly spanSeconds: number
  readonly population: TrendSeries
  readonly produced: TrendSeries
  readonly consumed: TrendSeries
}

/** Build one series from a sample field, computing its bounds in the same pass. */
function series(
  label: string,
  samples: readonly StatSample[],
  read: (s: StatSample) => number,
): TrendSeries {
  const points = samples.map(read)
  if (points.length === 0) return { label, points, latest: 0, min: 0, max: 0 }
  let min = points[0]
  let max = points[0]
  for (const value of points) {
    if (value < min) min = value
    if (value > max) max = value
  }
  return { label, points, latest: points[points.length - 1], min, max }
}

/**
 * Shape the recent samples into the three series the dashboard plots. The x-axis is sample
 * order (the ring holds one sample per tick, oldest → newest), so no timestamp is needed and
 * the result stays reproducible — the same samples always draw the same graph.
 */
export function trendData(samples: readonly StatSample[]): TrendData {
  return {
    sampleCount: samples.length,
    // Ticks are 1s apart (D1), so the sample count *is* the span. Derived from the samples
    // rather than a wall-clock read, which the sim layer must never take.
    spanSeconds: samples.length,
    population: series('Population', samples, (s) => s.population),
    produced: series('Produced /s', samples, (s) => s.produced),
    consumed: series('Consumed /s', samples, (s) => s.consumed),
  }
}
