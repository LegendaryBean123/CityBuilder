// Dumb resource-breakdown popover (§7.3 legibility): explains *why* a resource's
// net rate is what it is — each building that produces it (+) or consumes it as a
// recipe input (−, M7), plus the citizen food drain — netting to the HUD figure.
// Props in, no store access, no game logic; every number is computed by the root from
// the same modifier stack production uses.

import { formatNumber } from '../../utils/format'

export interface ResourceContributionView {
  readonly entityId: string
  readonly name: string
  readonly position: { readonly x: number; readonly y: number }
  /** Positive = this building produces the resource; negative = it consumes it (M7). */
  readonly amount: number
}

export interface ResourceBreakdownProps {
  readonly name: string
  readonly produced: number
  /** The citizen-food portion of consumption (0 for non-food) — the "Citizens eat" line. */
  readonly foodConsumed: number
  readonly net: number
  readonly contributions: ReadonlyArray<ResourceContributionView>
  /** Focus the building behind a contribution row (select it on the board). */
  readonly onPick: (entityId: string) => void
  readonly onClose: () => void
}

const rate = (n: number): string =>
  `${n > 0 ? '+' : ''}${formatNumber(Math.round(n * 100) / 100)}/s`

export function ResourceBreakdown({
  name,
  produced,
  foodConsumed,
  net,
  contributions,
  onPick,
  onClose,
}: ResourceBreakdownProps) {
  const hasSummary = foodConsumed > 0
  return (
    <div
      className="rounded-xl bg-slate-800 p-4 ring-1 ring-white/10"
      aria-label={`${name} breakdown`}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-base font-semibold text-white">{name}</div>
          <div className="text-xs text-slate-400">why this rate</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-200"
          aria-label="Close breakdown"
        >
          ✕
        </button>
      </div>

      <div className="mt-3 space-y-1 text-sm">
        {contributions.length === 0 ? (
          <div className="text-slate-400">No building produces or uses {name} yet.</div>
        ) : (
          contributions.map((c) => (
            <button
              key={c.entityId}
              type="button"
              onClick={() => onPick(c.entityId)}
              className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition hover:bg-slate-700/60"
            >
              <span className="text-slate-300">
                {c.name}{' '}
                <span className="text-xs text-slate-500">
                  ({c.position.x},{c.position.y})
                </span>
              </span>
              <span
                className={`tabular-nums font-medium ${c.amount < 0 ? 'text-red-400' : 'text-emerald-400'}`}
              >
                {rate(c.amount)}
              </span>
            </button>
          ))
        )}
      </div>

      {hasSummary && (
        <>
          <div className="mt-2 flex items-center justify-between border-t border-white/5 px-2 pt-2 text-sm">
            <span className="text-slate-400">Produced</span>
            <span className="tabular-nums font-medium text-emerald-400">{rate(produced)}</span>
          </div>
          <div className="flex items-center justify-between px-2 text-sm">
            <span className="text-slate-400">Citizens eat</span>
            <span className="tabular-nums font-medium text-red-400">{rate(-foodConsumed)}</span>
          </div>
        </>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-white/10 px-2 pt-2 text-sm font-semibold">
        <span className="text-slate-200">Net</span>
        <span
          className={`tabular-nums ${net > 0 ? 'text-emerald-400' : net < 0 ? 'text-red-400' : 'text-slate-300'}`}
        >
          {net === 0 ? '—' : rate(net)}
        </span>
      </div>
    </div>
  )
}
