import { formatNumber } from '../../utils/format'

interface ExampleCardProps {
  count: number
  onAdd: () => void
  onReset: () => void
}

/**
 * Dumb presentational component (props in, callbacks out) — the pattern every
 * ui/ component follows (TDD §4: ui/ never reaches into stores directly; the
 * app/ window root wires selectors → props and callbacks → intents).
 * Safe to delete once real UI exists.
 */
export function ExampleCard({ count, onAdd, onReset }: ExampleCardProps) {
  return (
    <div className="w-full max-w-sm rounded-2xl bg-slate-800 p-8 text-center shadow-xl ring-1 ring-white/10">
      <h1 className="text-2xl font-semibold text-white">Idle City Builder</h1>
      <p className="mt-1 text-sm text-slate-400">Foundation is wired up and ready.</p>

      <div className="mt-6 text-5xl font-bold tabular-nums text-emerald-400">
        {formatNumber(count)}
      </div>

      <div className="mt-6 flex justify-center gap-3">
        <button
          onClick={onAdd}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-900 transition hover:bg-emerald-400"
        >
          Add
        </button>
        <button
          onClick={onReset}
          className="rounded-lg bg-slate-700 px-4 py-2 font-medium text-slate-200 transition hover:bg-slate-600"
        >
          Reset
        </button>
      </div>
    </div>
  )
}
