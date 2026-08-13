// Dumb workforce panel (§9.4, M11 — GDD §18): the citizen pool and where it can go. Props in,
// no store access.
//
// Every figure here is *derived* from staffing rather than stored (§5.4), so the panel can never
// disagree with the buildings below it: `assigned` is the sum of the workers on the board, and
// `idle` is what's left over. Idle citizens are the panel's one call to action — they are free
// production standing still — so they get the amber treatment when there is somewhere to send
// them, and no colour at all when there isn't (an idle citizen with no open job is not the
// player's fault, and nagging about it would be noise).

export interface WorkforcePanelProps {
  readonly population: number
  readonly assigned: number
  readonly idle: number
  readonly housingCapacity: number
  readonly jobCapacity: number
  readonly openJobs: number
}

/** One labelled figure. Sub-values are muted so the eye lands on the number that matters. */
function Figure({
  label,
  value,
  detail,
  tone = 'text-slate-100',
}: {
  readonly label: string
  readonly value: string
  readonly detail?: string
  readonly tone?: string
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-lg font-semibold tabular-nums ${tone}`}>{value}</div>
      {detail !== undefined && <div className="text-[11px] text-slate-500">{detail}</div>}
    </div>
  )
}

export function WorkforcePanel({
  population,
  assigned,
  idle,
  housingCapacity,
  jobCapacity,
  openJobs,
}: WorkforcePanelProps) {
  const idleActionable = idle > 0 && openJobs > 0
  return (
    <section className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10" aria-label="Workforce">
      <h2 className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Workforce
      </h2>
      <div className="grid grid-cols-3 gap-3 px-1">
        <Figure
          label="Citizens"
          value={`${population}`}
          detail={`housing ${population}/${housingCapacity}`}
        />
        <Figure
          label="Working"
          value={`${assigned}`}
          detail={`of ${jobCapacity} job${jobCapacity === 1 ? '' : 's'}`}
        />
        <Figure
          label="Idle"
          value={`${idle}`}
          tone={idleActionable ? 'text-amber-400' : 'text-slate-100'}
          detail={openJobs > 0 ? `${openJobs} open` : 'no open jobs'}
        />
      </div>
      {idleActionable && (
        <p className="mt-2 px-1 text-xs text-amber-300/90">
          {idle} citizen{idle === 1 ? '' : 's'} idle with {openJobs} open job
          {openJobs === 1 ? '' : 's'} — assign {idle === 1 ? 'them' : 'them'} below for free output.
        </p>
      )}
    </section>
  )
}
