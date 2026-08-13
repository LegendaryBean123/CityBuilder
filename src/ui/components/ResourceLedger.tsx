// Dumb resource ledger (§9.4, M11 — GDD §18's headline element): one row per resource with
// its amount, storage bar, net rate, and the *forecast* — time-to-full or time-to-empty — so
// caps and shortages are predicted rather than discovered.
//
// Progressive disclosure lives here as the row itself: the default row is four numbers, and
// tapping it expands the contribution breakdown in place (rendered by the window through the
// `renderDetail` slot, so this component still holds no game logic and no store access).
// Nothing about *why* a rate is what it is appears until asked for.

import type { FillState, StorageForecast } from '../../systems/economy/storage'
import type { ResourceIssue } from '../../systems/advisor/bottleneck'
import { formatDuration, formatNumber } from '../../utils/format'
import type { ReactNode } from 'react'

export interface LedgerRowView {
  readonly forecast: StorageForecast
  readonly name: string
  /** What (if anything) is wrong with this resource — drives the row's colour and its icon. */
  readonly issue: ResourceIssue | null
}

export interface ResourceLedgerProps {
  readonly rows: ReadonlyArray<LedgerRowView>
  /** The row whose breakdown is open, or null — one at a time. */
  readonly expandedResourceId: string | null
  readonly onToggleRow: (resourceId: string) => void
  /** The expanded row's contents (the contribution breakdown), supplied by the window root. */
  readonly renderDetail: (resourceId: string) => ReactNode
}

/** The forecast phrase for a row: what it is heading toward, and how soon. */
function forecastLabel(
  state: FillState,
  secondsToFull: number | null,
  secondsToEmpty: number | null,
): string {
  if (state === 'full') return 'full'
  if (state === 'empty') return 'empty'
  if (state === 'filling' && secondsToFull !== null)
    return `~${formatDuration(secondsToFull)} to full`
  if (state === 'draining' && secondsToEmpty !== null)
    return `~${formatDuration(secondsToEmpty)} to empty`
  return 'steady'
}

const rate = (n: number): string =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatNumber(Math.round(Math.abs(n) * 100) / 100)}/s`

export function ResourceLedger({
  rows,
  expandedResourceId,
  onToggleRow,
  renderDetail,
}: ResourceLedgerProps) {
  return (
    <section className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10" aria-label="Resources">
      <h2 className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Resources
      </h2>
      <ul className="flex flex-col gap-0.5">
        {rows.map(({ forecast, name, issue }) => {
          const expanded = expandedResourceId === forecast.resourceId
          // Colour carries meaning only: red = draining, amber = about to overflow. A resource
          // simply filling up is not coloured — it is not a problem.
          const tone =
            issue === 'deficit'
              ? 'text-red-400'
              : issue === 'wasting'
                ? 'text-amber-400'
                : 'text-slate-400'
          return (
            <li key={forecast.resourceId}>
              <button
                type="button"
                onClick={() => onToggleRow(forecast.resourceId)}
                aria-expanded={expanded}
                aria-label={`${name} — why this rate`}
                className={`w-full rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-700/50 ${
                  expanded ? 'bg-slate-700/40' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-sm text-slate-200">
                    {issue !== null && (
                      <span aria-hidden className={tone}>
                        {issue === 'deficit' ? '▼' : '▲'}
                      </span>
                    )}
                    {name}
                  </span>
                  <span className="flex items-baseline gap-3 text-sm tabular-nums">
                    <span className="text-slate-200">
                      {formatNumber(Math.floor(forecast.amount))}
                      <span className="text-xs text-slate-500">
                        {forecast.cap > 0 ? ` / ${formatNumber(forecast.cap)}` : ''}
                      </span>
                    </span>
                    <span
                      className={`w-16 text-right ${
                        forecast.netRate > 0
                          ? 'text-emerald-400'
                          : forecast.netRate < 0
                            ? 'text-red-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {forecast.netRate === 0 ? '—' : rate(forecast.netRate)}
                    </span>
                    <span className={`w-28 text-right text-xs ${tone}`}>
                      {forecastLabel(
                        forecast.state,
                        forecast.secondsToFull,
                        forecast.secondsToEmpty,
                      )}
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-900/70">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                      issue === 'wasting'
                        ? 'bg-amber-400'
                        : issue === 'deficit'
                          ? 'bg-red-400/80'
                          : 'bg-emerald-500/60'
                    }`}
                    style={{ width: `${forecast.fillFraction * 100}%` }}
                  />
                </div>
              </button>
              {expanded && (
                <div className="px-1 pb-2 pt-1">{renderDetail(forecast.resourceId)}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
