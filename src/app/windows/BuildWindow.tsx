// The Build window root (§9.3, M11) — "what do I invest in next?".
//
// It owns the loop verbs *buy* and *research* (GDD §16): the catalog spends resources into
// inventory (purchase ≠ placement, §3.6 — the City window answers "where does it go"), and the
// technology tree spends Research Points on the DAG. Both are catalogs of things to commit to,
// which is why the tree lives here rather than in its own window; it is still built as its own
// self-contained view (GDD Gap 4), so promoting it later costs a move, not a rewrite.
//
// Data-driven throughout: the catalog is `registry.allBuildings()`, and a locked row names the
// requirement its definition declares. Adding a building changes nothing here.

import { dispatchIntent } from '../../state/dispatch'
import { registry } from '../../state/runtime'
import {
  selectBuildingUnlocked,
  selectCanAffordBuilding,
  selectHasResearchAvailable,
  selectResourceAmount,
  selectResourceRate,
  selectTechTree,
  selectUnmetRequirementsText,
} from '../../state/selectors'
import { useGameStore } from '../../state/stores/gameStore'
import { useUiStore } from '../../state/stores/uiStore'
import { RESEARCH } from '../../content'
import { ActionButton } from '../../ui/components/ActionButton'
import { TechTree } from '../../ui/components/TechTree'
import type { BuildingDef } from '../../types/content'
import { formatCost } from '../labels'

// The buyable catalog (data-driven — new buildings appear here with no code change).
const buyable = registry.allBuildings()

/**
 * One catalog entry (M4): a buy button when the building is unlocked, or a locked chip naming
 * the data-driven requirement to meet. Each subscribes to its own unlock/affordability signals,
 * so a row re-renders only when *its* gate flips.
 */
function BuildingCatalogRow({ def }: { readonly def: BuildingDef }) {
  const unlocked = useGameStore(selectBuildingUnlocked(def.id))
  const canAfford = useGameStore(selectCanAffordBuilding(def.id))
  const lockText = useGameStore(selectUnmetRequirementsText(def.id))

  if (!unlocked) {
    return (
      <span
        className="inline-flex items-center rounded-md bg-slate-800/60 px-3 py-2 text-sm text-slate-500 ring-1 ring-slate-700"
        title={`Locked: ${lockText}`}
      >
        🔒 {def.name} — {lockText}
      </span>
    )
  }
  return (
    <ActionButton
      label={`Buy ${def.name} (${formatCost(def.cost)})`}
      variant="secondary"
      disabled={!canAfford}
      onClick={() => dispatchIntent({ type: 'buyBuilding', defId: def.id })}
    />
  )
}

/** The research toggle (M9): opens the tree panel; a dot flags a researchable node waiting. */
function ResearchToggleButton() {
  const toggle = useUiStore((s) => s.toggleTechPanel)
  const open = useUiStore((s) => s.techPanelOpen)
  const hasResearch = useGameStore(selectHasResearchAvailable)
  return (
    <ActionButton
      label={`Research${open ? ' ▾' : ''}${hasResearch ? ' •' : ''}`}
      variant="secondary"
      onClick={toggle}
    />
  )
}

/** Smart wrapper: subscribes to the tech view + RP and dispatches the research intent (M9). */
function ResearchPanel() {
  const nodes = useGameStore(selectTechTree)
  const rp = useGameStore(selectResourceAmount(RESEARCH))
  const rpRate = useGameStore(selectResourceRate(RESEARCH))
  const close = useUiStore((s) => s.toggleTechPanel)
  return (
    <TechTree
      nodes={nodes}
      researchAmount={rp}
      researchRate={rpRate}
      formatCost={formatCost}
      onResearch={(techId) => dispatchIntent({ type: 'researchTech', techId })}
      onClose={close}
    />
  )
}

export function BuildWindow() {
  const techPanelOpen = useUiStore((s) => s.techPanelOpen)

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10" aria-label="Catalog">
        <div className="flex items-baseline justify-between px-1 pb-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Catalog</h2>
          <span className="text-xs text-slate-500">purchases go to your inventory</span>
        </div>
        <div className="flex flex-wrap gap-2 px-1">
          {buyable.map((def) => (
            <BuildingCatalogRow key={def.id} def={def} />
          ))}
        </div>
      </section>

      <section
        className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/10"
        aria-label="Research"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Research</h2>
          <ResearchToggleButton />
        </div>
        {techPanelOpen && (
          <div className="mt-2">
            <ResearchPanel />
          </div>
        )}
      </section>
    </div>
  )
}
