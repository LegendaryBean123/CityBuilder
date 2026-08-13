// Dumb resource chip (§9.4, M11): the compact HUD form of a resource — name, amount, and a
// net-rate arrow. The persistent top bar carries the *curated* set across all three windows
// (GDD §16), so it has to stay small; the full picture (cap, fill, time-to-full/empty) lives
// one tab away in Manage's ledger.
//
// Props in, no store access. The amount eases toward sim truth via the shared hook and always
// lands exactly on target (§7.3), so an offline-catch-up jump still reads correctly.

import { formatNumber } from '../../utils/format'
import { useAnimatedNumber } from '../useAnimatedNumber'

export interface ResourceChipProps {
  readonly name: string
  readonly amount: number
  readonly ratePerSec: number
  /** Amount ÷ cap in [0, 1] — drawn as a hairline underfill, the "how full" cue at a glance. */
  readonly fillFraction: number
  /** Amber when this resource is capping out or in deficit — the at-a-glance problem signal. */
  readonly attention?: boolean
}

export function ResourceChip({
  name,
  amount,
  ratePerSec,
  fillFraction,
  attention = false,
}: ResourceChipProps) {
  const shown = useAnimatedNumber(amount)
  // Direction is carried by an arrow as well as colour, so the signal survives a colourblind
  // reading (the style guide's "never on hue alone" rule).
  const arrow = ratePerSec > 0 ? '▲' : ratePerSec < 0 ? '▼' : ''
  const rateColor =
    ratePerSec > 0 ? 'text-emerald-400' : ratePerSec < 0 ? 'text-red-400' : 'text-slate-500'
  return (
    <div
      className={`min-w-[5.5rem] rounded-lg px-2.5 py-1.5 text-left ring-1 ${
        attention ? 'bg-amber-500/10 ring-amber-500/40' : 'bg-slate-800/80 ring-white/10'
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-400">{name}</span>
        <span className={`text-[11px] tabular-nums ${rateColor}`}>
          {arrow}
          {ratePerSec !== 0 ? Math.abs(Math.round(ratePerSec * 10) / 10) : ''}
        </span>
      </div>
      <div className="text-lg font-semibold tabular-nums leading-tight text-slate-100">
        {formatNumber(Math.floor(shown))}
      </div>
      <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-slate-900/70">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${
            fillFraction >= 0.95 ? 'bg-amber-400' : 'bg-emerald-500/60'
          }`}
          style={{ width: `${Math.max(0, Math.min(1, fillFraction)) * 100}%` }}
        />
      </div>
    </div>
  )
}
