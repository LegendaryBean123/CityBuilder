// Dumb trend chart (§9.4, M11): a small SVG line for one series from M8's ring buffer. Props
// in, no store access, no data fetching — it draws the points it is handed.
//
// Hand-drawn SVG rather than a charting library: the shape is one polyline, the project ships
// no chart dependency, and the bundle is already carrying Motion (an M18 watch-item). Scaling
// is per-series with a zero baseline so a flat line sits at the bottom rather than jittering
// across the whole box on float noise — a graph that exaggerates noise reads as instability
// the economy doesn't have.

export interface TrendChartProps {
  readonly label: string
  /** Values oldest → newest. Fewer than two points draws the empty state. */
  readonly points: ReadonlyArray<number>
  readonly max: number
  /** The newest value, shown as the headline figure. */
  readonly latest: number
  /** Pre-formatted suffix for the headline (e.g. "/s"). */
  readonly unit?: string
  /** Tailwind stroke class — the caller picks the series colour. */
  readonly stroke: string
}

const WIDTH = 240
const HEIGHT = 44

export function TrendChart({ label, points, max, latest, unit = '', stroke }: TrendChartProps) {
  // A zero-based scale: "how big is this" is the question, so the baseline must be 0.
  const ceiling = max > 0 ? max : 1
  const path =
    points.length < 2
      ? ''
      : points
          .map((value, i) => {
            const x = (i / (points.length - 1)) * WIDTH
            const y = HEIGHT - (value / ceiling) * HEIGHT
            return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
          })
          .join(' ')

  return (
    <figure className="rounded-lg bg-slate-900/50 p-2 ring-1 ring-white/5">
      <figcaption className="flex items-baseline justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="tabular-nums text-slate-200">
          {Math.round(latest * 10) / 10}
          {unit}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-1 h-11 w-full"
        role="img"
        aria-label={`${label} over the last ${points.length} seconds`}
      >
        {path === '' ? (
          <line
            x1="0"
            y1={HEIGHT - 1}
            x2={WIDTH}
            y2={HEIGHT - 1}
            className="stroke-slate-700"
            strokeWidth="1"
          />
        ) : (
          <path
            d={path}
            fill="none"
            className={stroke}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
    </figure>
  )
}
