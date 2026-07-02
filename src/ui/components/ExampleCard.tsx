import { useCounterStore } from '../../state/stores/useCounterStore'
import { formatNumber } from '../../utils/format'

/**
 * Wiring smoke-test component: confirms React + Tailwind + Zustand + a util all work together.
 * Safe to delete once real UI exists.
 */
export function ExampleCard() {
  const count = useCounterStore((state) => state.count)
  const increment = useCounterStore((state) => state.increment)
  const reset = useCounterStore((state) => state.reset)

  return (
    <div className="w-full max-w-sm rounded-2xl bg-slate-800 p-8 text-center shadow-xl ring-1 ring-white/10">
      <h1 className="text-2xl font-semibold text-white">Idle City Builder</h1>
      <p className="mt-1 text-sm text-slate-400">Foundation is wired up and ready.</p>

      <div className="mt-6 text-5xl font-bold tabular-nums text-emerald-400">
        {formatNumber(count)}
      </div>

      <div className="mt-6 flex justify-center gap-3">
        <button
          onClick={increment}
          className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-slate-900 transition hover:bg-emerald-400"
        >
          Add
        </button>
        <button
          onClick={reset}
          className="rounded-lg bg-slate-700 px-4 py-2 font-medium text-slate-200 transition hover:bg-slate-600"
        >
          Reset
        </button>
      </div>
    </div>
  )
}
