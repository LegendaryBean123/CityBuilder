// Dumb presentational component (§9.4): props in, no store access. Shows one
// resource's amount, net rate, and cap. Reused wherever a resource is displayed.

import { formatNumber } from '../../utils/format'

export interface ResourceReadoutProps {
  readonly name: string
  readonly amount: number
  readonly ratePerSec: number
  readonly cap: number
}

export function ResourceReadout({ name, amount, ratePerSec, cap }: ResourceReadoutProps) {
  // Net rate can be negative (e.g. a Food deficit) — show the sign and colour it.
  const rateLabel =
    ratePerSec > 0
      ? `+${formatNumber(ratePerSec)}/s`
      : ratePerSec < 0
        ? `${formatNumber(ratePerSec)}/s`
        : '—'
  const rateColor = ratePerSec > 0 ? 'text-emerald-500' : ratePerSec < 0 ? 'text-red-400' : ''
  return (
    <div className="rounded-xl bg-slate-800 px-5 py-4 ring-1 ring-white/10">
      <div className="text-sm font-medium text-slate-400">{name}</div>
      <div className="mt-1 text-4xl font-bold tabular-nums text-emerald-400">
        {formatNumber(Math.floor(amount))}
      </div>
      <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-slate-400">
        <span className={rateColor}>{rateLabel}</span>
        <span>cap {formatNumber(cap)}</span>
      </div>
    </div>
  )
}
