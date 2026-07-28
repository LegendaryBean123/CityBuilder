// The era / Advancement Project panel (M10) — a dumb presentational component (props in,
// callbacks out). It renders the progress view the selector computed; it owns no game truth and
// never reads the store.
//
// Clarity over polish, per the milestone brief, and the layout follows GDD §55's own structure so
// the gate reads the way it was designed: what era you are in and what it means · what the next
// era changes · the required core (the basket) · the "any N of M" menu with live progress · the
// commission button. Every condition shows *current / target*, so the player always knows exactly
// how close they are and never has to guess what the game wants (Pillar 5).

import type { EraProgressView } from '../../systems/eras'

interface EraPanelProps {
  readonly era: EraProgressView
  /** True when the basket is affordable and the gate is satisfied. */
  readonly canAdvance: boolean
  /** Format a resource basket like "150 Wood, 50 Stone" — passed in so this stays content-agnostic. */
  readonly formatCost: (cost: Readonly<Record<string, number>>) => string
  readonly onAdvance: () => void
  readonly onClose: () => void
}

/** One condition row: a checkbox, what it asks for, and how far along you are. */
function ConditionRow({
  label,
  current,
  target,
  met,
}: {
  readonly label: string
  readonly current: number
  readonly target: number
  readonly met: boolean
}) {
  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className={met ? 'text-emerald-300' : 'text-slate-300'}>
        <span aria-hidden>{met ? '✓' : '○'}</span> {label}
      </span>
      <span className={`tabular-nums text-xs ${met ? 'text-emerald-400' : 'text-slate-500'}`}>
        {Math.floor(Math.min(current, target))} / {target}
      </span>
    </li>
  )
}

export function EraPanel({ era, canAdvance, formatCost, onAdvance, onClose }: EraPanelProps) {
  return (
    <section className="rounded-xl bg-slate-900/95 p-4 ring-1 ring-slate-700" aria-label="Era">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            {era.currentName}{' '}
            <span className="text-xs font-normal text-slate-500">
              (era {era.step} of {era.totalEras})
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-300">{era.currentDescription}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close era panel"
          className="shrink-0 rounded-md px-2 py-1 text-sm text-slate-400 ring-1 ring-slate-700 transition hover:text-slate-200"
        >
          Close
        </button>
      </header>

      {era.next === null ? (
        <p className="text-sm text-slate-400">
          This is the final era — the city is yours to perfect.
        </p>
      ) : (
        <div className="rounded-lg bg-slate-800/70 p-3 ring-1 ring-slate-700">
          <h3 className="text-sm font-semibold text-slate-100">Advance to the {era.next.name}</h3>
          {/* What the next era *changes* is shown before you commit to it — advancing should be
              an informed decision, never a mystery box. */}
          <p className="mt-1 text-sm text-slate-300">{era.next.description}</p>

          <div className="mt-3 text-xs uppercase tracking-wide text-slate-400">Project cost</div>
          <p className="text-sm text-slate-200">{formatCost(era.next.cost)}</p>

          {era.next.unmetRequirements.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              🔒 {era.next.unmetRequirements.join(' · ')}
            </p>
          )}

          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wide text-slate-400">
              Any {era.next.requireAnyOf} of these
            </span>
            <span
              className={`text-xs ${
                era.next.metCount >= era.next.requireAnyOf ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {era.next.metCount} met
            </span>
          </div>
          <ul className="mt-1 flex flex-col gap-1">
            {era.next.conditions.map((c) => (
              <ConditionRow
                key={c.label}
                label={c.label}
                current={c.current}
                target={c.target}
                met={c.met}
              />
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {era.availability === 'available'
                ? 'Ready to advance.'
                : era.availability === 'unaffordable'
                  ? 'Conditions met — save up the project cost.'
                  : 'Keep building to open the project.'}
            </span>
            <button
              type="button"
              disabled={!canAdvance}
              onClick={onAdvance}
              className="rounded-md bg-amber-600 px-3 py-1 text-sm font-medium text-white transition enabled:hover:bg-amber-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
            >
              Advance Era
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
