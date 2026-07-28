// The City window root (§9.3, §9.5): the one "smart" UI file that knows the sim
// exists. It pulls board state via selectors, renders dumb components (grid, tray,
// selection panel), and translates every interaction into an intent. It owns no
// game truth — placement/adjacency numbers all come from the sim's modifier stack.
//
// Interaction model (stands in for drag-to-place): tap an inventory item to arm it,
// hover the board for a live validity + adjacency-bonus preview, tap a tile to
// place. Tap a building to inspect it; Move re-arms it; Remove returns it; Undo
// reverses the last spatial op (D5).

import { useEffect, useMemo, useState } from 'react'
import { FOOD, PLANKS, STONE, TOOLS, WOOD, RESEARCH } from '../content'
import { dispatchIntent } from '../state/dispatch'
import { initGame, resetGame, stopGame } from '../state/init'
import { registry } from '../state/runtime'
import {
  entityInfo,
  movePreview,
  placementPreview,
  selectBoardMaxed,
  selectBuildingUnlocked,
  selectCanAffordBuilding,
  selectCanExpandLand,
  selectEntities,
  selectHasStaffableWork,
  selectHousingCapacity,
  selectIdleCitizens,
  selectInventory,
  selectLandExpansionCostText,
  selectMap,
  selectNextHintText,
  selectOnboardingStep,
  selectOpenJobs,
  selectPopulation,
  resourceBreakdown,
  selectResourceAmount,
  selectResourceCap,
  selectResourceRate,
  selectTechTree,
  selectHasResearchAvailable,
  selectCanAdvanceEra,
  selectEraName,
  selectEraProgress,
  selectUndoDepth,
  selectUnmetRequirementsText,
} from '../state/selectors'
import { useGameStore } from '../state/stores/gameStore'
import { useUiStore } from '../state/stores/uiStore'
import {
  ADJACENCY_MODIFIER_TYPE,
  MARKET_MODIFIER_TYPE,
  ZONING_MODIFIER_TYPE,
} from '../systems/placement'
import { STAFFING_MODIFIER_TYPE } from '../systems/citizens/staffing'
import { ActionButton } from '../ui/components/ActionButton'
import { BoardGrid, type BoardTileView } from '../ui/components/BoardGrid'
import { CitizenBar } from '../ui/components/CitizenBar'
import { IdlePrompt } from '../ui/components/IdlePrompt'
import { InventoryTray, type InventoryItemView } from '../ui/components/InventoryTray'
import { Onboarding } from '../ui/components/Onboarding'
import { ResourceBreakdown } from '../ui/components/ResourceBreakdown'
import { SessionMetrics } from '../ui/components/SessionMetrics'
import { TechTree } from '../ui/components/TechTree'
import { EraPanel } from '../ui/components/EraPanel'
import { useSessionMetrics } from '../state/sessionMetrics'
import { ResourceReadout } from '../ui/components/ResourceReadout'
import {
  SelectionPanel,
  type ProductionLineView,
  type ConsumptionLineView,
  type StatusView,
} from '../ui/components/SelectionPanel'
import type { CityState } from '../types/state'
import type { BuildingDef } from '../types/content'
import { formatNumber } from '../utils/format'
import { toIndex } from '../engine/spatial/grid'

const resourceName = (id: string): string => registry.findResource(id)?.name ?? id
const buildingName = (id: string): string => registry.findBuilding(id)?.name ?? id

/** Format an away-duration in seconds as a compact "3h 12m" / "5m" / "40s" label. */
function formatAway(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`
  if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`
  return `${s}s`
}

// The buyable catalog (data-driven — new buildings appear here with no code change).
const buyable = registry.allBuildings()
const formatCost = (cost: Readonly<Record<string, number>>): string =>
  Object.entries(cost)
    .map(([id, amount]) => `${amount} ${resourceName(id)}`)
    .join(', ')

// The headline resources shown in the HUD: the M3 raws plus the M7 refined goods
// (Planks, Tools), so a player watches a whole chain fill at a glance.
const HUD_RESOURCES = [WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH] as const

// Playtest instrumentation is opt-in via `?playtest` so the default MVP stays clean
// (Checkpoint A: observe behaviour on a shared build without cluttering everyone's UI).
const PLAYTEST_MODE =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('playtest')

/** The `?playtest` session-metrics footer (behavioral observation), or nothing by default. */
function SessionMetricsFooter() {
  const m = useSessionMetrics()
  const minutes = Math.max(0, Math.floor((Date.now() - m.startedAt) / 60000))
  return (
    <SessionMetrics
      placements={m.placements}
      rearrangements={m.rearrangements}
      removals={m.removals}
      purchases={m.purchases}
      expansions={m.expansions}
      minutes={minutes}
    />
  )
}

// The three spatial-bonus types: terrain adjacency (M2/D11), the Market radius aura (M4/D14),
// and neighbour zoning (M10/D27). All are "where it sits" effects, summed for the ghost/panel
// location label — so the placement preview shows the *net* consequence of a tile, including a
// zoning penalty. Without zoning here, a player would hover a tile beside a House, see "+30%",
// place, and only then discover the nuisance: the preview must not lie about the board.
const LOCATION_BONUS_TYPES: readonly string[] = [
  ADJACENCY_MODIFIER_TYPE,
  MARKET_MODIFIER_TYPE,
  ZONING_MODIFIER_TYPE,
]

/** Net location-% on an output — the "+40%" / "−15%" ghost/panel label. */
function locationBonusPercent(modifiers: readonly { type: string; value: number }[]): number {
  return modifiers
    .filter((m) => LOCATION_BONUS_TYPES.includes(m.type))
    .reduce((sum, m) => sum + m.value, 0)
}

/** Signed percent label for the placement ghost ("+40%" / "−15%"), or nothing when neutral. */
function locationLabel(modifiers: readonly { type: string; value: number }[]): string | undefined {
  const pct = locationBonusPercent(modifiers)
  if (Math.abs(pct) < 0.005) return undefined
  return `${pct > 0 ? '+' : '−'}${Math.round(Math.abs(pct) * 100)}%`
}

/** One HUD resource tile — its own primitive subscriptions, so only it re-renders.
 *  Tapping it opens the "why this rate" breakdown (M6 legibility). */
function HudResource({ resourceId }: { readonly resourceId: string }) {
  const amount = useGameStore(selectResourceAmount(resourceId))
  const rate = useGameStore(selectResourceRate(resourceId))
  const cap = useGameStore(selectResourceCap(resourceId))
  const selectResource = useUiStore((s) => s.selectResource)
  const selected = useUiStore((s) => s.selectedResourceId === resourceId)
  return (
    <button
      type="button"
      onClick={() => selectResource(resourceId)}
      aria-label={`${resourceName(resourceId)} — show breakdown`}
      className={`rounded-xl text-left transition ${selected ? 'ring-2 ring-sky-400' : 'ring-1 ring-transparent hover:ring-white/20'}`}
    >
      <ResourceReadout
        name={resourceName(resourceId)}
        amount={amount}
        ratePerSec={rate}
        cap={cap}
      />
    </button>
  )
}

/**
 * One catalog entry (M4): a buy button when the building is unlocked, or a locked
 * chip naming the data-driven requirement to meet. Each subscribes to its own
 * unlock/affordability signals, so a row re-renders only when *its* gate flips.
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

/** The land-expansion button (M4): grows the board a step, or shows "maxed". */
function ExpandLandButton() {
  const canExpand = useGameStore(selectCanExpandLand)
  const maxed = useGameStore(selectBoardMaxed)
  const costText = useGameStore(selectLandExpansionCostText)
  return (
    <ActionButton
      label={maxed ? 'Land maxed' : `Expand Land (${costText ?? '—'})`}
      variant="secondary"
      disabled={!canExpand}
      onClick={() => dispatchIntent({ type: 'expandLand' })}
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

/** The era toggle (M10): opens the Advancement Project panel; a dot flags a ready advance. */
function EraToggleButton() {
  const toggle = useUiStore((s) => s.toggleEraPanel)
  const open = useUiStore((s) => s.eraPanelOpen)
  const eraName = useGameStore(selectEraName)
  const canAdvance = useGameStore(selectCanAdvanceEra)
  return (
    <ActionButton
      label={`${eraName}${open ? ' ▾' : ''}${canAdvance ? ' •' : ''}`}
      variant="secondary"
      onClick={toggle}
    />
  )
}

/** Smart wrapper: subscribes to the era progress view and dispatches the advance intent (M10). */
function EraProjectPanel() {
  const era = useGameStore(selectEraProgress)
  const canAdvance = useGameStore(selectCanAdvanceEra)
  const close = useUiStore((s) => s.toggleEraPanel)
  return (
    <EraPanel
      era={era}
      canAdvance={canAdvance}
      formatCost={formatCost}
      onAdvance={() => dispatchIntent({ type: 'advanceEra' })}
      onClose={close}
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

export function GameScreen() {
  useEffect(() => {
    let active = true
    void initGame().then(() => {
      if (!active) stopGame()
    })
    return () => {
      active = false
      stopGame()
    }
  }, [])

  // Citizen pool (primitive subscriptions → re-render only when the number changes).
  const population = useGameStore(selectPopulation)
  const idle = useGameStore(selectIdleCitizens)
  const housing = useGameStore(selectHousingCapacity)
  const openJobs = useGameStore(selectOpenJobs)
  const hasStaffableWork = useGameStore(selectHasStaffableWork)

  // "What should I do next?" — the contextual bottleneck hint (M4). A stable string,
  // so this re-renders only when the advice changes, not every tick.
  const nextHintText = useGameStore(selectNextHintText)

  // First-run onboarding (M6): a derived step (null once the loop is learned), plus an
  // ephemeral session dismissal so a returning player isn't re-taught.
  const onboardingStepId = useGameStore(selectOnboardingStep)
  const onboardingDismissed = useUiStore((s) => s.onboardingDismissed)
  const dismissOnboarding = useUiStore((s) => s.dismissOnboarding)

  // Board branches (stable refs across ticks; change only on placement — D2).
  const map = useGameStore(selectMap)
  const entities = useGameStore(selectEntities)
  const inventory = useGameStore(selectInventory)
  const undoDepth = useGameStore(selectUndoDepth)

  // View state (ephemeral): selection + arm mode from uiStore; hover is board-local.
  const selectedEntityId = useUiStore((s) => s.selectedEntityId)
  const mode = useUiStore((s) => s.mode)
  const armPlace = useUiStore((s) => s.armPlace)
  const armMove = useUiStore((s) => s.armMove)
  const selectEntity = useUiStore((s) => s.selectEntity)
  const clearMode = useUiStore((s) => s.clearMode)
  const welcomeBack = useUiStore((s) => s.welcomeBack)
  const dismissWelcomeBack = useUiStore((s) => s.dismissWelcomeBack)
  const selectedResourceId = useUiStore((s) => s.selectedResourceId)
  const selectResource = useUiStore((s) => s.selectResource)
  const techPanelOpen = useUiStore((s) => s.techPanelOpen)
  const eraPanelOpen = useUiStore((s) => s.eraPanelOpen)
  const eraAdvancedTo = useUiStore((s) => s.eraAdvancedTo)
  const dismissEraAdvanced = useUiStore((s) => s.dismissEraAdvanced)

  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)

  // Restart is destructive (wipes the save), so it's a two-step confirm rather than
  // a single click. This is pure view state — it never touches the sim.
  const [confirmingRestart, setConfirmingRestart] = useState(false)

  // The city snapshot for preview/inspect (placement forecasts, the selection panel,
  // resource breakdowns). Board identity + population come from the reactive selectors
  // above (so it always matches what this screen rendered with); the resource ledger and
  // sim bookkeeping come from the live sim state via getState(). Crucially it carries the
  // *real* resources — not a fake empty ledger — so ledger-reading production (M7's
  // input-consuming recipes) forecasts against actual stock. Memoised on the stable board
  // branches + population, it refreshes at exactly the cadence that changes a *rate*
  // (place/move/remove, staffing, inventory, population) and never forces a per-tick
  // re-render. Resource *amounts* drift between those events, which is fine: forecasts
  // assume availability (like the full-staffing preview), and rates don't depend on amounts.
  const boardCity = useMemo<CityState>(
    // Spread the live city and override only the branches this screen rendered with, rather than
    // re-listing every field: an additive state slice (M8's stats, M9's research, M10's era) then
    // flows through untouched instead of forcing an edit here — the UI has no business enumerating
    // the sim's bookkeeping.
    () => ({
      ...useGameStore.getState().game.world.city,
      map,
      entities,
      inventory,
      population,
    }),
    [map, entities, inventory, population],
  )

  // Resource breakdown for the tapped HUD tile (M6 legibility): per-building
  // contributions + consumption, from the same snapshot — recomputes only when a rate
  // could have changed, never per tick.
  const resourceInfo = useMemo(() => {
    if (!selectedResourceId) return null
    return resourceBreakdown(boardCity, selectedResourceId)
  }, [selectedResourceId, boardCity])

  const entityByTile = useMemo(() => {
    const m = new Map<number, (typeof entities)[number]>()
    for (const e of entities) m.set(toIndex(e.position.x, e.position.y, map.width), e)
    return m
  }, [entities, map.width])

  const tiles: BoardTileView[] = []
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const ent = entityByTile.get(toIndex(x, y, map.width))
      tiles.push({
        x,
        y,
        terrain: map.tiles[toIndex(x, y, map.width)],
        entityId: ent?.id,
        marker: ent ? (registry.findBuilding(ent.defId)?.name.charAt(0) ?? '?') : undefined,
        // "Working" = staffed (the ambient pulse cue). Unstaffed buildings sit quiet.
        active: (ent?.workers ?? 0) > 0,
      })
    }
  }

  // Live preview for the hovered tile while arming a place/move.
  let previewValid = false
  let previewLabel: string | undefined
  if (hover && mode.kind === 'placing') {
    const p = placementPreview(boardCity, mode.defId, hover.x, hover.y)
    previewValid = p.placeability.ok
    previewLabel = locationLabel(p.forecast[0]?.modifiers ?? [])
  } else if (hover && mode.kind === 'moving') {
    const p = movePreview(boardCity, mode.entityId, hover.x, hover.y)
    previewValid = p.placeability.ok
    previewLabel = locationLabel(p.forecast[0]?.modifiers ?? [])
  }

  const handleTileClick = (x: number, y: number): void => {
    if (mode.kind === 'placing') {
      dispatchIntent({ type: 'placeBuilding', defId: mode.defId, x, y })
      // Keep arming while copies remain; otherwise drop back to inspect mode.
      const remaining = useGameStore.getState().game.world.city.inventory[mode.defId] ?? 0
      if (remaining <= 0) clearMode()
      return
    }
    if (mode.kind === 'moving') {
      dispatchIntent({ type: 'moveBuilding', entityId: mode.entityId, x, y })
      clearMode()
      return
    }
    // Idle: select the entity on the tile, or clear the selection.
    const ent = entityByTile.get(toIndex(x, y, map.width))
    selectEntity(ent?.id ?? null)
  }

  const inventoryItems: InventoryItemView[] = Object.entries(inventory).map(([defId, count]) => ({
    defId,
    name: registry.findBuilding(defId)?.name ?? defId,
    count,
  }))

  // "Welcome back" summary: what happened while away — the changes line (net
  // resources + population), the away-duration, any newly-unlocked buildings, and a
  // note when the 4h cap clipped the absence. Derived purely from the replay result.
  const welcomeBackView = useMemo(() => {
    if (!welcomeBack) return null
    const changes = Object.entries(welcomeBack.gained)
      .filter(([, v]) => Math.abs(v) >= 0.5)
      .map(([id, v]) => `${v > 0 ? '+' : ''}${formatNumber(Math.floor(v))} ${resourceName(id)}`)
    if (welcomeBack.populationDelta !== 0) {
      const d = welcomeBack.populationDelta
      changes.push(`${d > 0 ? '+' : ''}${d} ${Math.abs(d) === 1 ? 'citizen' : 'citizens'}`)
    }
    const unlocked = welcomeBack.unlockedDefIds.map(buildingName)
    return {
      away: formatAway(welcomeBack.awaySeconds),
      capped: welcomeBack.capped,
      changesLine: changes.length > 0 ? `${changes.join(', ')} while away.` : null,
      unlocked,
    }
  }, [welcomeBack])

  const selectedInfo = selectedEntityId ? entityInfo(boardCity, selectedEntityId) : null
  const productionLines: ProductionLineView[] =
    selectedInfo?.production.map((o) => ({
      resource: resourceName(o.resourceId),
      base: o.base,
      effective: o.effective,
      // The full modifier chain (adjacency + market + staffing), skipping no-ops, so
      // the panel explains every reason effective ≠ base — including a red −% when the
      // building is understaffed. Reuses the stack's typed modifiers; no recomputation.
      bonuses: o.modifiers
        .filter((m) => m.value !== 0)
        .map((m) => ({
          label:
            m.type === MARKET_MODIFIER_TYPE
              ? 'market'
              : m.type === STAFFING_MODIFIER_TYPE
                ? 'staffing'
                : // A zoning modifier's `source` is the *neighbouring* def id (M10), so it reads
                  // as "beside House" rather than a bare terrain-style label — naming the cause
                  // is the whole point of the breakdown when the number went *down*.
                  m.type === ZONING_MODIFIER_TYPE
                  ? `beside ${buildingName(m.source ?? '')}`
                  : (m.source ?? 'adjacency'),
          percent: m.value,
        })),
    })) ?? []

  // Recipe inputs (M7): what a refined building draws each second (empty for extractors).
  const consumptionLines: ConsumptionLineView[] =
    selectedInfo?.consumption.map((i) => ({
      resource: resourceName(i.resourceId),
      effective: i.effective,
    })) ?? []

  // "Why is it (not) running" chip (M7) — the single most useful legibility cue for a
  // chain: producing / starved (which input is missing) / idle (no worker). Derived from
  // the same recipe + ledger the sim uses, so it never lies about what's happening.
  const statusView: StatusView | null = ((): StatusView | null => {
    const status = selectedInfo?.status
    if (!status || status.state === 'inactive') return null
    if (status.state === 'starved') {
      const missing = status.limitingResourceId ? resourceName(status.limitingResourceId) : 'inputs'
      return { label: `Starved — needs ${missing}`, tone: 'starved' }
    }
    if (status.state === 'unstaffed') return { label: 'Idle — assign a worker', tone: 'unstaffed' }
    return { label: 'Producing', tone: 'producing' }
  })()

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-5 px-4 py-8">
      {/* Fixed to the viewport's top-right so the restart control is always in reach,
          never scrolled out of view. Destructive, so it's a two-step confirm. */}
      <div className="fixed right-4 top-4 z-50 flex items-center gap-2">
        {confirmingRestart ? (
          <>
            <span className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-500/30">
              Restart from scratch? This erases your progress.
            </span>
            <ActionButton
              label="Restart"
              variant="secondary"
              onClick={() => {
                setConfirmingRestart(false)
                void resetGame()
              }}
            />
            <ActionButton
              label="Cancel"
              variant="secondary"
              onClick={() => setConfirmingRestart(false)}
            />
          </>
        ) : (
          <ActionButton
            label="Restart"
            variant="secondary"
            onClick={() => setConfirmingRestart(true)}
          />
        )}
      </div>

      <header>
        <h1 className="text-2xl font-bold text-white">Idle City Builder</h1>
        <p className="text-sm text-slate-400">
          Gather, buy, place next to good terrain, then staff it — location and labour both change
          output.
        </p>
      </header>

      {onboardingStepId && !onboardingDismissed && (
        <Onboarding step={onboardingStepId} onSkip={dismissOnboarding} />
      )}

      {/* The era-advance beat (M10): driven entirely by the `eraAdvanced` event through a
          read-only bus subscriber, so the celebration is presentation and the progression is
          state — the banner can be dismissed, ignored, or deleted without touching the sim. */}
      {eraAdvancedTo && (
        <div className="flex items-start justify-between gap-3 rounded-lg bg-amber-500/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
          <span>
            🏛️ A new era begins: <strong>{eraAdvancedTo}</strong>. New buildings are available — and
            the board scores differently now, so it&apos;s worth a fresh look at your layout.
          </span>
          <button
            type="button"
            onClick={dismissEraAdvanced}
            className="text-amber-400 hover:text-amber-200"
            aria-label="Dismiss era notice"
          >
            ✕
          </button>
        </div>
      )}

      {welcomeBack && welcomeBack.ticks > 0 && welcomeBackView && (
        <div className="flex items-start justify-between gap-3 rounded-lg bg-emerald-500/15 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
          <div className="flex flex-col gap-1">
            <span>
              Welcome back! You were away {welcomeBackView.away}.{' '}
              {welcomeBackView.changesLine ?? 'Nothing changed while away.'}
            </span>
            {welcomeBackView.unlocked.length > 0 && (
              <span className="text-emerald-200">
                🔓 Unlocked while away: {welcomeBackView.unlocked.join(', ')}
              </span>
            )}
            {welcomeBackView.capped && (
              <span className="text-emerald-400/80">(Offline progress is capped at 4 hours.)</span>
            )}
          </div>
          <button
            type="button"
            onClick={dismissWelcomeBack}
            className="text-emerald-400 hover:text-emerald-200"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {HUD_RESOURCES.map((id) => (
          <HudResource key={id} resourceId={id} />
        ))}
      </div>

      {resourceInfo && (
        <ResourceBreakdown
          name={resourceName(resourceInfo.resourceId)}
          produced={resourceInfo.produced}
          foodConsumed={resourceInfo.foodConsumed}
          net={resourceInfo.net}
          contributions={resourceInfo.contributions}
          onPick={(entityId) => selectEntity(entityId)}
          onClose={() => selectResource(null)}
        />
      )}

      <CitizenBar population={population} idle={idle} housingCapacity={housing} />

      {/* The "what should I do next?" bottleneck hint (M4) — always shown, updates dynamically. */}
      <div className="flex items-center gap-2 rounded-lg bg-sky-500/10 px-4 py-2 text-sm text-sky-200 ring-1 ring-sky-500/25">
        <span aria-hidden>💡</span>
        <span>{nextHintText}</span>
      </div>

      {hasStaffableWork && <IdlePrompt idle={idle} openJobs={openJobs} />}

      <div className="flex flex-wrap gap-3">
        <ActionButton label="Gather Wood (+1)" onClick={() => dispatchIntent({ type: 'tap' })} />
        <ExpandLandButton />
        <EraToggleButton />
        <ResearchToggleButton />
        <ActionButton
          label={`Undo${undoDepth > 0 ? ` (${undoDepth})` : ''}`}
          variant="secondary"
          disabled={undoDepth === 0}
          onClick={() => {
            dispatchIntent({ type: 'undoSpatial' })
            clearMode()
          }}
        />
      </div>

      {eraPanelOpen && <EraProjectPanel />}
      {techPanelOpen && <ResearchPanel />}

      <div className="flex flex-wrap gap-3">
        {buyable.map((def) => (
          <BuildingCatalogRow key={def.id} def={def} />
        ))}
      </div>

      <InventoryTray
        items={inventoryItems}
        armedDefId={mode.kind === 'placing' ? mode.defId : null}
        onArm={armPlace}
      />

      <BoardGrid
        width={map.width}
        tiles={tiles}
        selectedEntityId={selectedEntityId}
        previewAt={mode.kind === 'idle' ? null : hover}
        previewValid={previewValid}
        previewLabel={previewLabel}
        onTileEnter={(x, y) => setHover({ x, y })}
        onTileLeave={() => setHover(null)}
        onTileClick={handleTileClick}
      />

      {selectedInfo && (
        <SelectionPanel
          name={selectedInfo.name}
          position={selectedInfo.entity.position}
          terrain={selectedInfo.terrain}
          consumption={consumptionLines}
          production={productionLines}
          status={statusView}
          staffing={
            selectedInfo.workerCapacity > 0
              ? {
                  workers: selectedInfo.workers,
                  capacity: selectedInfo.workerCapacity,
                  canAssign: idle > 0,
                  onAssign: () =>
                    dispatchIntent({ type: 'assignWorker', entityId: selectedInfo.entity.id }),
                  onUnassign: () =>
                    dispatchIntent({ type: 'unassignWorker', entityId: selectedInfo.entity.id }),
                }
              : null
          }
          moving={mode.kind === 'moving' && mode.entityId === selectedInfo.entity.id}
          onMove={() => armMove(selectedInfo.entity.id)}
          onRemove={() => {
            dispatchIntent({ type: 'removeBuilding', entityId: selectedInfo.entity.id })
            selectEntity(null)
          }}
          onClose={() => selectEntity(null)}
        />
      )}

      {PLAYTEST_MODE && <SessionMetricsFooter />}
    </main>
  )
}
