// Dumb selection panel (§9.3 select → inspect → act): shows why a placed building
// produces what it does — base rate, adjacency bonuses, effective rate, its tile —
// and exposes move/remove. All numbers arrive as props (computed by the root from
// the same modifier stack production uses), so this component holds no game logic.

import { formatNumber } from '../../utils/format'

export interface ProductionLineView {
  readonly resource: string
  readonly base: number
  readonly effective: number
  /**
   * The full modifier chain behind this output — adjacency, market, *and* staffing —
   * each a signed percent (e.g. forest +40%, staffing −50% when understaffed). Drawn
   * straight from the modifier stack, so it explains exactly why effective ≠ base.
   */
  readonly bonuses: ReadonlyArray<{ readonly label: string; readonly percent: number }>
}

/** One recipe input a building draws (M7): its effective per-second consumption. */
export interface ConsumptionLineView {
  readonly resource: string
  readonly effective: number
}

/**
 * Why the building is (not) running (M7). `tone` picks the chip colour: `producing`
 * (green), `starved` (amber — an input ran dry), `unstaffed` (slate — no workers).
 * Null for a building that produces nothing (House, Market, Town Hall).
 */
export interface StatusView {
  readonly label: string
  readonly tone: 'producing' | 'starved' | 'unstaffed'
}

/** Staffing controls for a staffable building (M3). Absent → the building has no worker slots. */
export interface StaffingView {
  readonly workers: number
  readonly capacity: number
  /** Whether an idle citizen is available to fill the next slot (disables + when false). */
  readonly canAssign: boolean
  readonly onAssign: () => void
  readonly onUnassign: () => void
}

export interface SelectionPanelProps {
  readonly name: string
  readonly position: { readonly x: number; readonly y: number }
  readonly terrain: string | undefined
  /** Recipe inputs this building consumes (M7); empty for raw extractors and non-producers. */
  readonly consumption: ReadonlyArray<ConsumptionLineView>
  readonly production: ReadonlyArray<ProductionLineView>
  /** Running/starved/unstaffed chip (M7), or null for a non-producer. */
  readonly status: StatusView | null
  /** Staffing controls, or null for a building with no workforce (e.g. a House). */
  readonly staffing: StaffingView | null
  readonly moving: boolean
  readonly onMove: () => void
  readonly onRemove: () => void
  readonly onClose: () => void
}

const STATUS_CLASSES: Record<StatusView['tone'], string> = {
  producing: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  starved: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  unstaffed: 'bg-slate-700/50 text-slate-300 ring-white/10',
}

export function SelectionPanel({
  name,
  position,
  terrain,
  consumption,
  production,
  status,
  staffing,
  moving,
  onMove,
  onRemove,
  onClose,
}: SelectionPanelProps) {
  return (
    <div className="rounded-xl bg-slate-800 p-4 ring-1 ring-white/10" aria-label="Selection">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-base font-semibold text-white">{name}</div>
          <div className="text-xs text-slate-400">
            tile {position.x},{position.y} · {terrain ?? 'unknown'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-200"
          aria-label="Close panel"
        >
          ✕
        </button>
      </div>

      {status && (
        <div
          className={`mt-3 inline-flex rounded-md px-2 py-1 text-xs font-medium ring-1 ${STATUS_CLASSES[status.tone]}`}
        >
          {status.label}
        </div>
      )}

      {consumption.length > 0 && (
        <div className="mt-3 space-y-1">
          <div className="text-xs uppercase tracking-wide text-slate-500">Consumes</div>
          {consumption.map((line) => (
            <div key={line.resource} className="flex items-center justify-between text-sm">
              <span className="text-slate-300">{line.resource}</span>
              <span className="tabular-nums font-semibold text-red-400">
                −{formatNumber(line.effective)}/s
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 space-y-2">
        {consumption.length > 0 && production.length > 0 && (
          <div className="text-xs uppercase tracking-wide text-slate-500">Produces</div>
        )}
        {production.map((line) => {
          const boosted = line.effective > line.base
          return (
            <div key={line.resource} className="text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">{line.resource}</span>
                <span
                  className={`tabular-nums font-semibold ${boosted ? 'text-emerald-400' : 'text-slate-200'}`}
                >
                  {formatNumber(line.effective)}/s
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-400">
                <span>base {formatNumber(line.base)}/s</span>
                {line.bonuses.map((b) => (
                  <span
                    key={b.label}
                    className={b.percent < 0 ? 'text-red-400' : 'text-emerald-400'}
                  >
                    {b.percent < 0 ? '' : '+'}
                    {Math.round(b.percent * 100)}% {b.label}
                  </span>
                ))}
                {line.bonuses.length === 0 && <span>no bonuses</span>}
              </div>
            </div>
          )
        })}
      </div>

      {staffing && (
        <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900/50 px-3 py-2">
          <span className="text-sm text-slate-300">
            Workers{' '}
            <span className="tabular-nums font-semibold text-slate-100">
              {staffing.workers}/{staffing.capacity}
            </span>
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={staffing.onUnassign}
              disabled={staffing.workers === 0}
              aria-label="Unassign worker"
              className="h-8 w-8 rounded-lg bg-slate-700 text-lg font-bold text-slate-100 ring-1 ring-white/10 transition hover:bg-slate-600 disabled:opacity-40"
            >
              −
            </button>
            <button
              type="button"
              onClick={staffing.onAssign}
              disabled={!staffing.canAssign || staffing.workers >= staffing.capacity}
              aria-label="Assign worker"
              className="h-8 w-8 rounded-lg bg-emerald-500/80 text-lg font-bold text-white ring-1 ring-emerald-400/40 transition hover:bg-emerald-500 disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onMove}
          className={`rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition ${
            moving
              ? 'bg-amber-400 text-slate-900 ring-amber-300'
              : 'bg-slate-700 text-slate-100 ring-white/10 hover:bg-slate-600'
          }`}
        >
          {moving ? 'Click a tile…' : 'Move'}
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg bg-red-500/80 px-3 py-2 text-sm font-semibold text-white ring-1 ring-red-400/40 transition hover:bg-red-500"
        >
          Remove
        </button>
      </div>
    </div>
  )
}
