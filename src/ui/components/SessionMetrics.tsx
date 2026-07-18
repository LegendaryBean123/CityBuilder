// Dumb playtest footer (§9.4): a subtle readout of this session's *behavioral*
// counts, for observers running a `?playtest` build. Props in, no store access. It
// surfaces rearrangements first — the MVP's key success signal — so an observer can
// record what the player did, not what they say they liked.

export interface SessionMetricsProps {
  readonly placements: number
  readonly rearrangements: number
  readonly removals: number
  readonly purchases: number
  readonly expansions: number
  /** Whole minutes elapsed this session. */
  readonly minutes: number
}

export function SessionMetrics({
  placements,
  rearrangements,
  removals,
  purchases,
  expansions,
  minutes,
}: SessionMetricsProps) {
  const stat = (label: string, value: number, highlight = false) => (
    <span className={highlight ? 'text-amber-300' : 'text-slate-400'}>
      <span className="tabular-nums font-semibold">{value}</span> {label}
    </span>
  )
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-slate-900/60 px-4 py-2 text-xs text-slate-500 ring-1 ring-white/5"
      aria-label="Playtest session"
    >
      <span className="font-semibold uppercase tracking-wide text-slate-600">Session</span>
      {stat('rearranges', rearrangements, true)}
      {stat('placed', placements)}
      {stat('bought', purchases)}
      {stat('removed', removals)}
      {stat('expansions', expansions)}
      {stat('min', minutes)}
    </div>
  )
}
