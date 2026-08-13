// Dumb building list (§9.4, M11 — GDD §18's "Buildings (assignable)" panel): every producing
// building with its staffing, output, efficiency, and inline −/+ worker controls. Props in,
// callbacks out; the window root turns those callbacks into the existing assign/unassign
// intents, so this is the *analytical* half of the "worker assignment lives in both windows"
// decision (GDD Gap 2) — the City board keeps the contextual half.
//
// The two controls above the list are the minimalism mechanism for the densest screen: an
// "issues only" filter (on by default) and a sort, so the panel prioritises itself instead of
// asking the player to scan. Everything deeper — the full modifier chain behind a rate — stays
// on the board, one jump away.

import type { BuildingHealth, BuildingSort } from '../../systems/advisor/bottleneck'
import { formatNumber } from '../../utils/format'

export interface BuildingRowView {
  readonly entityId: string
  readonly name: string
  readonly position: { readonly x: number; readonly y: number }
  readonly workers: number
  readonly capacity: number
  /** Its current output, pre-formatted by the root (e.g. "1.4 Wood/s"); empty when idle. */
  readonly outputLabel: string
  /** Current ÷ potential output, in [0, 1]. */
  readonly efficiency: number
  readonly health: BuildingHealth
  /** For a starved building, the input it is short of — named, because that is the fix. */
  readonly missingResource?: string
  /** Whether an idle citizen exists to fill the next slot. */
  readonly canAssign: boolean
}

export interface BuildingListProps {
  readonly rows: ReadonlyArray<BuildingRowView>
  /** How many buildings exist in total — so a filtered list can say what it is hiding. */
  readonly totalCount: number
  readonly sort: BuildingSort
  readonly onSortChange: (sort: BuildingSort) => void
  readonly issuesOnly: boolean
  readonly onToggleIssuesOnly: () => void
  readonly onAssign: (entityId: string) => void
  readonly onUnassign: (entityId: string) => void
  /** Show this building on the board — the cross-window link (GDD Gap 1). */
  readonly onJump: (entityId: string) => void
}

const HEALTH_LABEL: Record<BuildingHealth, string> = {
  starved: 'Starved',
  unstaffed: 'No workers',
  understaffed: 'Understaffed',
  healthy: 'Running',
  inactive: 'Idle',
}

const HEALTH_CLASS: Record<BuildingHealth, string> = {
  starved: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  unstaffed: 'bg-red-500/10 text-red-300 ring-red-500/25',
  understaffed: 'bg-slate-700/50 text-slate-300 ring-white/10',
  healthy: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25',
  inactive: 'bg-slate-700/50 text-slate-400 ring-white/10',
}

const SORTS: ReadonlyArray<{ readonly id: BuildingSort; readonly label: string }> = [
  { id: 'bottleneck', label: 'Bottlenecks' },
  { id: 'output', label: 'Output' },
  { id: 'name', label: 'Name' },
]

/** The −/+ worker stepper (the shared "worker stepper" element from §9.4). */
function WorkerStepper({
  row,
  onAssign,
  onUnassign,
}: {
  readonly row: BuildingRowView
  readonly onAssign: (entityId: string) => void
  readonly onUnassign: (entityId: string) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <span className="w-9 text-right text-sm tabular-nums text-slate-300">
        {row.workers}/{row.capacity}
      </span>
      <button
        type="button"
        onClick={() => onUnassign(row.entityId)}
        disabled={row.workers === 0}
        aria-label={`Unassign worker from ${row.name}`}
        className="h-7 w-7 rounded-md bg-slate-700 text-base font-bold text-slate-100 ring-1 ring-white/10 transition hover:bg-slate-600 disabled:opacity-30"
      >
        −
      </button>
      <button
        type="button"
        onClick={() => onAssign(row.entityId)}
        disabled={!row.canAssign || row.workers >= row.capacity}
        aria-label={`Assign worker to ${row.name}`}
        className="h-7 w-7 rounded-md bg-emerald-500/80 text-base font-bold text-white ring-1 ring-emerald-400/40 transition hover:bg-emerald-500 disabled:opacity-30"
      >
        +
      </button>
    </div>
  )
}

export function BuildingList({
  rows,
  totalCount,
  sort,
  onSortChange,
  issuesOnly,
  onToggleIssuesOnly,
  onAssign,
  onUnassign,
  onJump,
}: BuildingListProps) {
  return (
    <section className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10" aria-label="Buildings">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Buildings</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleIssuesOnly}
            aria-pressed={issuesOnly}
            className={`rounded-md px-2 py-1 text-xs font-medium ring-1 transition ${
              issuesOnly
                ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                : 'bg-slate-800 text-slate-400 ring-white/10 hover:text-slate-200'
            }`}
          >
            ⚠ Issues only
          </button>
          <div className="flex overflow-hidden rounded-md ring-1 ring-white/10">
            {SORTS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onSortChange(option.id)}
                aria-pressed={sort === option.id}
                className={`px-2 py-1 text-xs font-medium transition ${
                  sort === option.id
                    ? 'bg-slate-700 text-slate-100'
                    : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="px-1 py-3 text-sm text-slate-400">
          {totalCount === 0
            ? 'No producing buildings yet — buy one in Build, then place it in the City.'
            : issuesOnly
              ? '✓ Nothing needs attention — every building is staffed and supplied.'
              : 'No buildings match.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {rows.map((row) => (
            <li
              key={row.entityId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-700/40"
            >
              <div className="min-w-[9rem] flex-1">
                <button
                  type="button"
                  onClick={() => onJump(row.entityId)}
                  aria-label={`Show ${row.name} at ${row.position.x},${row.position.y} in the city`}
                  className="text-left text-sm text-slate-200 underline-offset-2 hover:text-white hover:underline"
                >
                  {row.name}{' '}
                  <span className="text-xs text-slate-500">
                    ({row.position.x},{row.position.y})
                  </span>
                </button>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`inline-flex rounded px-1.5 py-0.5 font-medium ring-1 ${HEALTH_CLASS[row.health]}`}
                  >
                    {HEALTH_LABEL[row.health]}
                    {row.missingResource !== undefined ? ` — needs ${row.missingResource}` : ''}
                  </span>
                  {row.capacity > 0 && (
                    <span className="tabular-nums text-slate-500">
                      {formatNumber(Math.round(row.efficiency * 100))}%
                    </span>
                  )}
                </div>
              </div>
              <span className="w-24 text-right text-sm tabular-nums text-slate-300">
                {row.outputLabel}
              </span>
              {row.capacity > 0 ? (
                <WorkerStepper row={row} onAssign={onAssign} onUnassign={onUnassign} />
              ) : (
                <span className="w-[7.25rem]" />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
