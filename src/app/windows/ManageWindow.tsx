// The Manage window root (§9.3, §9.5, M11) — the economy's dashboard and control room.
// It answers two questions and nothing else: *is my economy healthy* (the ledger) and *who
// works where* (the workforce). It pulls every figure through selectors and turns every
// interaction into an existing intent; it owns no game truth and computes no rate.
//
// This is the GDD's highest-risk window for minimalism (§18), so the disclosure rules are
// deliberate and load-bearing:
//   • The default view is *rates and problems* — a ledger row is four numbers, the building
//     list opens filtered to what's wrong, and the graphs start collapsed.
//   • Depth is always one tap and never more: tap a resource → the contribution breakdown
//     opens in place; tap a building → the City board with it selected and its full modifier
//     chain on show.
//   • Nothing here is a second source of truth. The ledger's rates come from the same
//     `netProductionRates` the HUD uses, the breakdown from the same `entityProduction` the
//     sim runs, the graphs from M8's ring buffer. If a number is on this screen, the thing
//     that produced it can be found.

import { useEffect, useMemo, useState } from 'react'
import { dispatchIntent } from '../../state/dispatch'
import { registry } from '../../state/runtime'
import {
  resourceBreakdown,
  selectBuildingRows,
  selectCity,
  selectIdleCitizens,
  selectLedger,
  selectWorkforce,
} from '../../state/selectors'
import { useGameStore } from '../../state/stores/gameStore'
import { useUiStore } from '../../state/stores/uiStore'
import { useStatisticsRing } from '../../state/statistics'
import { resourceIssue, sortBuildingRows } from '../../systems/advisor/bottleneck'
import { trendData } from '../../systems/stats'
import { ringItems } from '../../systems/stats'
import { BuildingList, type BuildingRowView } from '../../ui/components/BuildingList'
import { ResourceBreakdown } from '../../ui/components/ResourceBreakdown'
import { ResourceLedger, type LedgerRowView } from '../../ui/components/ResourceLedger'
import { TrendChart } from '../../ui/components/TrendChart'
import { WorkforcePanel } from '../../ui/components/WorkforcePanel'

const resourceName = (id: string): string => registry.findResource(id)?.name ?? id

/** A building's current output as one compact label ("1.4 Wood/s"), or a dash when idle. */
function outputLabel(
  outputs: readonly { readonly resourceId: string; readonly effective: number }[],
): string {
  const parts = outputs
    .filter((o) => o.effective > 0)
    .map((o) => `${Math.round(o.effective * 100) / 100} ${resourceName(o.resourceId)}/s`)
  return parts.length > 0 ? parts.join(' · ') : '—'
}

/** The collapsed-by-default graphs, drawn from M8's transient ring buffer (D3). */
function Trends() {
  const open = useUiStore((s) => s.trendsOpen)
  const toggle = useUiStore((s) => s.toggleTrends)
  // The ring is a separate, never-saved store; `samples` is a stable reference that changes
  // only when a sample is pushed, so this subscription is as narrow as the data allows.
  const samples = useStatisticsRing((s) => s.samples)
  const data = useMemo(() => trendData(ringItems(samples)), [samples])

  return (
    <section className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10" aria-label="Trends">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-1 text-xs font-semibold uppercase tracking-wide text-slate-400 transition hover:text-slate-200"
      >
        <span>Trends</span>
        <span className="font-normal normal-case tracking-normal text-slate-500">
          last {data.spanSeconds}s {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <TrendChart
            label={data.population.label}
            points={data.population.points}
            max={data.population.max}
            latest={data.population.latest}
            stroke="stroke-sky-400"
          />
          <TrendChart
            label={data.produced.label}
            points={data.produced.points}
            max={data.produced.max}
            latest={data.produced.latest}
            stroke="stroke-emerald-400"
          />
          <TrendChart
            label={data.consumed.label}
            points={data.consumed.points}
            max={data.consumed.max}
            latest={data.consumed.latest}
            stroke="stroke-amber-400"
          />
        </div>
      )}
    </section>
  )
}

export function ManageWindow() {
  const ledger = useGameStore(selectLedger)
  const rows = useGameStore(selectBuildingRows)
  const workforce = useGameStore(selectWorkforce)
  const idle = useGameStore(selectIdleCitizens)
  const city = useGameStore(selectCity)

  const expandedResourceId = useUiStore((s) => s.selectedResourceId)
  const selectResource = useUiStore((s) => s.selectResource)
  const jumpToBuilding = useUiStore((s) => s.jumpToBuilding)
  const sort = useUiStore((s) => s.buildingSort)
  const setSort = useUiStore((s) => s.setBuildingSort)
  const issuesOnly = useUiStore((s) => s.issuesOnly)
  const toggleIssuesOnly = useUiStore((s) => s.toggleIssuesOnly)

  const ledgerRows: LedgerRowView[] = ledger.map((forecast) => ({
    forecast,
    name: resourceName(forecast.resourceId),
    issue: resourceIssue(forecast),
  }))

  // Rows shown under the filter are *pinned* for as long as the player is looking at this
  // question. Without it, staffing an unstaffed building resolves its issue and the row —
  // along with the +/− control being clicked — vanishes mid-interaction, so a two-slot
  // building can never be filled from the filtered list. Pinning keeps the narrow definition
  // of an "issue" (understaffed is not an alarm) while letting the player finish the job.
  //
  // Local component state, not uiStore: it is single-component and transient, and because the
  // inactive canvases unmount, leaving Manage clears it for free — a fresh visit asks the
  // question again.
  const [pinned, setPinned] = useState<ReadonlySet<string>>(() => new Set())

  // Changing the filter or the sort is a new question, so the old answer's pins are dropped.
  useEffect(() => setPinned(new Set()), [issuesOnly, sort])

  useEffect(() => {
    if (!issuesOnly) return
    setPinned((prev) => {
      let next: Set<string> | null = null
      for (const row of rows) {
        if (row.hasIssue && !prev.has(row.entityId)) (next ??= new Set(prev)).add(row.entityId)
      }
      // Identity is preserved when nothing new appeared, so this never loops.
      return next ?? prev
    })
  }, [rows, issuesOnly])

  // Filter, then sort: the filter is *what* you're looking at, the sort is the order. Both are
  // view state, so changing either re-orders the same derived rows without recomputing a rate.
  const visibleRows: BuildingRowView[] = useMemo(() => {
    const filtered = issuesOnly ? rows.filter((r) => r.hasIssue || pinned.has(r.entityId)) : rows
    return sortBuildingRows(filtered, sort).map((r) => ({
      entityId: r.entityId,
      name: r.name,
      position: r.position,
      workers: r.workers,
      capacity: r.capacity,
      outputLabel: outputLabel(r.outputs),
      efficiency: r.efficiency,
      health: r.health,
      missingResource:
        r.status.state === 'starved' && r.status.limitingResourceId !== undefined
          ? resourceName(r.status.limitingResourceId)
          : undefined,
      canAssign: idle > 0,
    }))
  }, [rows, issuesOnly, sort, idle, pinned])

  return (
    <div className="flex flex-col gap-3">
      <WorkforcePanel {...workforce} />

      <div className="grid gap-3 lg:grid-cols-2">
        <ResourceLedger
          rows={ledgerRows}
          expandedResourceId={expandedResourceId}
          onToggleRow={selectResource}
          // The breakdown is the same one the HUD has shown since M6, built from the same
          // `entityProduction` + `entityConsumption` the sim applies — so "why is this rate what
          // it is" has one answer everywhere it is asked.
          renderDetail={(resourceId) => {
            const info = resourceBreakdown(city, resourceId)
            return (
              <ResourceBreakdown
                name={resourceName(info.resourceId)}
                produced={info.produced}
                foodConsumed={info.foodConsumed}
                net={info.net}
                contributions={info.contributions}
                onPick={jumpToBuilding}
                onClose={() => selectResource(null)}
              />
            )
          }}
        />

        <BuildingList
          rows={visibleRows}
          totalCount={rows.length}
          sort={sort}
          onSortChange={setSort}
          issuesOnly={issuesOnly}
          onToggleIssuesOnly={toggleIssuesOnly}
          onAssign={(entityId) => dispatchIntent({ type: 'assignWorker', entityId })}
          onUnassign={(entityId) => dispatchIntent({ type: 'unassignWorker', entityId })}
          onJump={jumpToBuilding}
        />
      </div>

      <Trends />
    </div>
  )
}
