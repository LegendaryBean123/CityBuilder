// The City window root (§9.3, §9.5) — the spatial board and the soul of the game.
//
// It owns the loop verbs *place, move, rearrange, expand* (GDD §16), plus the cold-start
// gather that precedes them all. Everything here was the original single screen (M2–M7); M11
// moved it behind a tab without changing what it does. It pulls board state via selectors and
// translates every interaction into an intent — it owns no game truth, and every placement
// number comes from the sim's modifier stack.
//
// Interaction model (stands in for drag-to-place): tap an inventory item to arm it, hover the
// board for a live validity + adjacency-bonus preview, tap a tile to place. Tap a building to
// inspect it; Move re-arms it; Remove returns it; Undo reverses the last spatial op (D5).

import { useEffect, useMemo, useState } from 'react'
import { dispatchIntent } from '../../state/dispatch'
import { registry } from '../../state/runtime'
import {
  entityInfo,
  movePreview,
  placementPreview,
  selectBoardMaxed,
  selectCanExpandLand,
  selectEntities,
  selectHasStaffableWork,
  selectIdleCitizens,
  selectInventory,
  selectLandExpansionCostText,
  selectMap,
  selectOpenJobs,
  selectPopulation,
  selectUndoDepth,
} from '../../state/selectors'
import { useGameStore } from '../../state/stores/gameStore'
import { useUiStore } from '../../state/stores/uiStore'
import {
  ADJACENCY_MODIFIER_TYPE,
  MARKET_MODIFIER_TYPE,
  ZONING_MODIFIER_TYPE,
} from '../../systems/placement'
import { STAFFING_MODIFIER_TYPE } from '../../systems/citizens/staffing'
import { ActionButton } from '../../ui/components/ActionButton'
import { BoardGrid, type BoardTileView } from '../../ui/components/BoardGrid'
import { IdlePrompt } from '../../ui/components/IdlePrompt'
import { InventoryTray, type InventoryItemView } from '../../ui/components/InventoryTray'
import {
  SelectionPanel,
  type ProductionLineView,
  type ConsumptionLineView,
  type StatusView,
} from '../../ui/components/SelectionPanel'
import type { CityState } from '../../types/state'
import { toIndex } from '../../engine/spatial/grid'
import { buildingName, resourceName } from '../labels'

/** [tuning] How long a jumped-to building keeps flashing before it settles into a plain selection. */
const HIGHLIGHT_MS = 1000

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

export function CityWindow() {
  const population = useGameStore(selectPopulation)
  const idle = useGameStore(selectIdleCitizens)
  const openJobs = useGameStore(selectOpenJobs)
  const hasStaffableWork = useGameStore(selectHasStaffableWork)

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
  const highlight = useUiStore((s) => s.highlight)
  const clearHighlight = useUiStore((s) => s.clearHighlight)

  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)

  // The post-jump flash is presentation with a lifetime, so it expires here rather than
  // lingering in view state. Keyed on `highlight.key`, so jumping to the same building twice
  // restarts the timer instead of silently doing nothing.
  useEffect(() => {
    if (!highlight) return
    const timer = setTimeout(clearHighlight, HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [highlight, clearHighlight])

  // The city snapshot for preview/inspect (placement forecasts, the selection panel). Board
  // identity + population come from the reactive selectors above (so it always matches what
  // this window rendered with); the resource ledger and sim bookkeeping come from the live sim
  // state via getState(). Crucially it carries the *real* resources — not a fake empty ledger —
  // so ledger-reading production (M7's input-consuming recipes) forecasts against actual stock.
  // Memoised on the stable board branches + population, it refreshes at exactly the cadence
  // that changes a *rate* (place/move/remove, staffing, inventory, population) and never forces
  // a per-tick re-render. Resource *amounts* drift between those events, which is fine:
  // forecasts assume availability (like the full-staffing preview), and rates don't depend on
  // amounts.
  const boardCity = useMemo<CityState>(
    // Spread the live city and override only the branches this window rendered with, rather
    // than re-listing every field: an additive state slice (M8's stats, M9's research, M10's
    // era) then flows through untouched instead of forcing an edit here — the UI has no
    // business enumerating the sim's bookkeeping.
    () => ({
      ...useGameStore.getState().game.world.city,
      map,
      entities,
      inventory,
      population,
    }),
    [map, entities, inventory, population],
  )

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

  const selectedInfo = selectedEntityId ? entityInfo(boardCity, selectedEntityId) : null
  const productionLines: ProductionLineView[] =
    selectedInfo?.production.map((o) => ({
      resource: resourceName(o.resourceId),
      base: o.base,
      effective: o.effective,
      // The full modifier chain (adjacency + market + staffing), skipping no-ops, so the panel
      // explains every reason effective ≠ base — including a red −% when the building is
      // understaffed. Reuses the stack's typed modifiers; no recomputation.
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

  // "Why is it (not) running" chip (M7) — the single most useful legibility cue for a chain:
  // producing / starved (which input is missing) / idle (no worker). Derived from the same
  // recipe + ledger the sim uses, so it never lies about what's happening.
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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <ActionButton label="Gather Wood (+1)" onClick={() => dispatchIntent({ type: 'tap' })} />
        <ExpandLandButton />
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

      {hasStaffableWork && <IdlePrompt idle={idle} openJobs={openJobs} />}

      <InventoryTray
        items={inventoryItems}
        armedDefId={mode.kind === 'placing' ? mode.defId : null}
        onArm={armPlace}
      />

      <BoardGrid
        width={map.width}
        tiles={tiles}
        selectedEntityId={selectedEntityId}
        highlightedEntityId={highlight?.entityId ?? null}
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
    </div>
  )
}
