// Dumb selection panel (§9.3 select → inspect → act): shows why a placed building
// produces what it does — base rate, adjacency bonuses, effective rate, its tile —
// and exposes move/remove. All numbers arrive as props (computed by the root from
// the same modifier stack production uses), so this component holds no game logic.

import { formatNumber } from '../../utils/format'

export interface ProductionLineView {
  readonly resource: string
  readonly base: number
  readonly effective: number
  /** Adjacency contributions, e.g. [{ label: 'forest ×4', percent: 0.4 }]. */
  readonly bonuses: ReadonlyArray<{ readonly label: string; readonly percent: number }>
}

export interface SelectionPanelProps {
  readonly name: string
  readonly position: { readonly x: number; readonly y: number }
  readonly terrain: string | undefined
  readonly production: ReadonlyArray<ProductionLineView>
  readonly moving: boolean
  readonly onMove: () => void
  readonly onRemove: () => void
  readonly onClose: () => void
}

export function SelectionPanel({
  name,
  position,
  terrain,
  production,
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

      <div className="mt-3 space-y-2">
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
                  <span key={b.label} className="text-emerald-400">
                    +{Math.round(b.percent * 100)}% {b.label}
                  </span>
                ))}
                {line.bonuses.length === 0 && <span>no adjacency bonus</span>}
              </div>
            </div>
          )
        })}
      </div>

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
