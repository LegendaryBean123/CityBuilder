// The research tree panel (M9) — a dumb presentational component (props in, callbacks out).
// It renders the node view models the selector computed; it owns no game truth and never reads
// the store. Minimal by design (GDD §69 "reachable from the Build window, architected to
// graduate into its own window later"): branches as columns, nodes labelled with cost, effect,
// prerequisites, and status, with mutually-exclusive keystone forks called out — every node
// shows its exact effect and price (Pillar 5, no blind picks).

import type { TechNodeView, TechAvailability } from '../../systems/tech'

interface TechTreeProps {
  readonly nodes: readonly TechNodeView[]
  readonly researchAmount: number
  readonly researchRate: number
  /** Format an RP cost like "20 Research" — passed in so the component stays content-agnostic. */
  readonly formatCost: (cost: Readonly<Record<string, number>>) => string
  readonly onResearch: (techId: string) => void
  readonly onClose: () => void
}

/** Human label + colour for each node status. */
const STATUS_META: Record<
  TechAvailability,
  { readonly label: string; readonly className: string }
> = {
  unlocked: { label: '✓ Researched', className: 'text-emerald-400' },
  available: { label: 'Available', className: 'text-sky-300' },
  unaffordable: { label: 'Need more Research', className: 'text-amber-400' },
  locked: { label: 'Locked', className: 'text-slate-500' },
  excluded: { label: '✕ Alternative chosen', className: 'text-rose-400' },
}

function TechNode({
  node,
  formatCost,
  onResearch,
}: {
  readonly node: TechNodeView
  readonly formatCost: TechTreeProps['formatCost']
  readonly onResearch: TechTreeProps['onResearch']
}) {
  const status = STATUS_META[node.availability]
  return (
    <li className="rounded-lg bg-slate-800/70 p-3 ring-1 ring-slate-700">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium text-slate-100">{node.name}</span>
        {node.exclusiveGroup !== undefined && (
          <span
            className="rounded bg-fuchsia-900/50 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-fuchsia-300 ring-1 ring-fuchsia-700"
            title="Keystone fork — researching one permanently excludes the other this run"
          >
            pick one
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-300">{node.description}</p>
      <div className="mt-1 text-xs text-slate-400">Cost: {formatCost(node.cost)}</div>
      {node.availability === 'locked' && node.unmetRequirements.length > 0 && (
        <div className="mt-1 text-xs text-slate-500">🔒 {node.unmetRequirements.join(' · ')}</div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className={`text-xs ${status.className}`}>{status.label}</span>
        {(node.availability === 'available' || node.availability === 'unaffordable') && (
          <button
            type="button"
            disabled={node.availability !== 'available'}
            onClick={() => onResearch(node.id)}
            className="rounded-md bg-sky-600 px-3 py-1 text-sm font-medium text-white transition enabled:hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
          >
            Research
          </button>
        )}
      </div>
    </li>
  )
}

export function TechTree({
  nodes,
  researchAmount,
  researchRate,
  formatCost,
  onResearch,
  onClose,
}: TechTreeProps) {
  // Branch lanes in first-seen order; nodes within a lane ordered by tier (stable otherwise).
  const branches: string[] = []
  for (const n of nodes) if (!branches.includes(n.branch)) branches.push(n.branch)

  return (
    <section
      className="rounded-xl bg-slate-900/95 p-4 ring-1 ring-slate-700"
      aria-label="Research tree"
    >
      <header className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Research</h2>
          <p className="text-xs text-slate-400">
            {researchAmount.toFixed(0)} Research{' '}
            <span className="text-slate-500">
              ({researchRate >= 0 ? '+' : ''}
              {researchRate.toFixed(1)}/s)
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close research"
          className="rounded-md px-2 py-1 text-sm text-slate-400 ring-1 ring-slate-700 transition hover:text-slate-200"
        >
          Close
        </button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {branches.map((branch) => (
          <div key={branch}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              {branch}
            </h3>
            <ul className="flex flex-col gap-2">
              {nodes
                .filter((n) => n.branch === branch)
                .sort((a, b) => a.tier - b.tier)
                .map((node) => (
                  <TechNode
                    key={node.id}
                    node={node}
                    formatCost={formatCost}
                    onResearch={onResearch}
                  />
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
