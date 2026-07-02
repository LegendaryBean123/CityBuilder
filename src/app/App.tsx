import { ExampleCard } from '../ui/components/ExampleCard'
import { useCounterStore } from '../state/stores/useCounterStore'

/**
 * Window root: wires store selectors → props and callbacks → store actions,
 * keeping ui/ components dumb (TDD §4). Real windows will dispatch intents here
 * instead of calling store actions directly.
 */
export default function App() {
  const count = useCounterStore((state) => state.count)
  const increment = useCounterStore((state) => state.increment)
  const reset = useCounterStore((state) => state.reset)

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 p-6">
      <ExampleCard count={count} onAdd={increment} onReset={reset} />
    </main>
  )
}
