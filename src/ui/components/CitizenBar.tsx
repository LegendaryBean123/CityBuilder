// Dumb citizen summary (§9.4, M3): the aggregate pool at a glance — total, idle,
// and housing headroom. Props in, no store access. Idle is highlighted when there
// are citizens standing around (the actionable state).

export interface CitizenBarProps {
  readonly population: number
  readonly idle: number
  readonly housingCapacity: number
}

export function CitizenBar({ population, idle, housingCapacity }: CitizenBarProps) {
  return (
    <div
      className="flex items-center justify-between rounded-xl bg-slate-800 px-5 py-3 ring-1 ring-white/10"
      aria-label="Citizens"
    >
      <div>
        <div className="text-sm font-medium text-slate-400">Citizens</div>
        <div className="text-2xl font-bold tabular-nums text-white">{population}</div>
      </div>
      <div className="flex gap-5 text-right text-xs tabular-nums text-slate-400">
        <div>
          <div className={idle > 0 ? 'text-amber-400' : 'text-slate-300'}>{idle}</div>
          <div>idle</div>
        </div>
        <div>
          <div className="text-slate-300">
            {population}/{housingCapacity}
          </div>
          <div>housing</div>
        </div>
      </div>
    </div>
  )
}
