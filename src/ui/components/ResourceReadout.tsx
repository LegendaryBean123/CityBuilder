// Dumb presentational component (§9.4): props in, no store access. Shows one
// resource's amount, net rate, and cap. Reused wherever a resource is displayed.
// The headline number eases toward sim truth and a fill meter tracks amount/cap —
// both presentation only (§7.3), so the value shown always converges on the sim.

import { formatNumber } from '../../utils/format'
import { useAnimatedNumber } from '../useAnimatedNumber'

export interface ResourceReadoutProps {
  readonly name: string
  readonly amount: number
  readonly ratePerSec: number
  readonly cap: number
}

export function ResourceReadout({ name, amount, ratePerSec, cap }: ResourceReadoutProps) {
  const shown = useAnimatedNumber(amount)
  // Net rate can be negative (e.g. a Food deficit) — show the sign and colour it.
  const rateLabel =
    ratePerSec > 0
      ? `+${formatNumber(ratePerSec)}/s`
      : ratePerSec < 0
        ? `${formatNumber(ratePerSec)}/s`
        : '—'
  const rateColor = ratePerSec > 0 ? 'text-emerald-500' : ratePerSec < 0 ? 'text-red-400' : ''
  const fillPct = cap > 0 ? Math.max(0, Math.min(1, shown / cap)) * 100 : 0
  const nearFull = fillPct >= 95
  return (
    <div className="rounded-xl bg-slate-800 px-5 py-4 ring-1 ring-white/10">
      <div className="text-sm font-medium text-slate-400">{name}</div>
      <div className="mt-1 text-4xl font-bold tabular-nums text-emerald-400">
        {formatNumber(Math.floor(shown))}
      </div>
      {/* Fill meter (amount / cap) — an at-a-glance "how full" cue; turns amber near cap. */}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-900/70">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${
            nearFull ? 'bg-amber-400' : 'bg-emerald-500/70'
          }`}
          style={{ width: `${fillPct}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-slate-400">
        <span className={rateColor}>{rateLabel}</span>
        <span>cap {formatNumber(cap)}</span>
      </div>
    </div>
  )
}
