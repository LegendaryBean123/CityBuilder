// Selectors (§5.5): the read contract. Components subscribe through these narrow,
// primitive-returning functions so a component re-renders only when *its* number
// changes (structural sharing, D2, keeps unchanged branches identity-stable).
// Derived values (rates, affordability, counts) are computed here, never stored.

import { canAfford } from '../systems/economy/economy'
import { consumptionRates, netProductionRates } from '../systems/economy/rates'
import {
  entityProduction,
  entityConsumption,
  inputRates,
  productionStatus,
  type OutputBreakdown,
  type InputBreakdown,
  type ProductionStatus,
} from '../systems/production/production'
import { canPlace, canMove, type Placeability } from '../systems/placement'
import {
  assignedCitizens,
  hasStaffableWork,
  housingCapacity,
  idleCitizens,
  jobCapacity,
  openJobs,
  workforceCapacity,
} from '../systems/citizens/citizens'
import { isBuildingUnlocked, unmetRequirements } from '../systems/unlocks/unlocks'
import { cityLedger, type StorageForecast } from '../systems/economy/storage'
import {
  buildingRows,
  countIssues,
  rankLedger,
  type BuildingRow,
} from '../systems/advisor/bottleneck'
import { techTreeView, type TechNodeView } from '../systems/tech'
import { eraAvailability, eraProgressView, type EraProgressView } from '../systems/eras'
import { canExpandLand, isBoardMaxed, landExpansionCost } from '../systems/placement/land'
import { nextHint } from '../systems/advisor/advisor'
import { onboardingStep, type OnboardingStep } from '../systems/onboarding/onboarding'
import { registry, spatial } from './runtime'
import type { CityState, EntityState, Inventory, MapState } from '../types/state'
import type { GameStoreState } from './stores/gameStore'

/** Current amount of a resource (primitive → cheap subscription). */
export const selectResourceAmount =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.resources[resourceId]?.amount ?? 0

/** Storage cap of a resource. */
export const selectResourceCap =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.resources[resourceId]?.cap ?? 0

/**
 * Net production rate per second for a resource (derived through the modifier
 * stack). Consumption (the citizen food drain today; M7 recipe inputs next) is
 * subtracted generically via `netProductionRates` — no per-resource branch here — so
 * the HUD shows the *net* flow (can be negative → a deficit the player must fix).
 */
export const selectResourceRate =
  (resourceId: string) =>
  (s: GameStoreState): number =>
    netProductionRates(s.game.world.city, registry, spatial)[resourceId] ?? 0

/** How many of a given building the player owns. */
export const selectBuildingCount =
  (defId: string) =>
  (s: GameStoreState): number =>
    s.game.world.city.entities.reduce((n, e) => (e.defId === defId ? n + 1 : n), 0)

/** Whether the player can currently afford a building. */
export const selectCanAffordBuilding =
  (defId: string) =>
  (s: GameStoreState): boolean => {
    const def = registry.findBuilding(defId)
    return def ? canAfford(s.game.world.city, def.cost) : false
  }

// ── Board reads (M2) ─────────────────────────────────────────────────────────
// These return branch references that are identity-stable across production ticks
// (structural sharing, D2) and change only on a placement op — so a board/tray/
// panel subscribed to them re-renders on place/move/remove, never every tick.

/**
 * The whole city branch. A deliberately *wide* subscription — the city reference changes on
 * every production tick — so it is only for views that already redraw every tick (the Manage
 * dashboard's live figures). Anything on the hot path that doesn't should take a narrower
 * selector below.
 */
export const selectCity = (s: GameStoreState): CityState => s.game.world.city

/** The board's terrain (stable ref; regenerated only at city creation). */
export const selectMap = (s: GameStoreState): MapState => s.game.world.city.map

/** All placed entities (stable ref; new array on any placement op). */
export const selectEntities = (s: GameStoreState): ReadonlyArray<EntityState> =>
  s.game.world.city.entities

/** Unplaced buildings by def id (stable ref; new object on buy/place/remove). */
export const selectInventory = (s: GameStoreState): Inventory => s.game.world.city.inventory

/** How deep the spatial-undo stack is (0 → nothing to undo). */
export const selectUndoDepth = (s: GameStoreState): number => s.game.world.city.undo.length

/** A placed entity by id, or undefined. */
export const selectEntityById =
  (entityId: string | null) =>
  (s: GameStoreState): EntityState | undefined =>
    entityId ? s.game.world.city.entities.find((e) => e.id === entityId) : undefined

// ── Citizen pool reads (M3) ──────────────────────────────────────────────────
// Aggregate counts; assigned/idle/housing/jobs are all *derived* (never stored),
// recomputed from the current placement + population.

/** Total citizens (the aggregate pool). */
export const selectPopulation = (s: GameStoreState): number => s.game.world.city.population

/** Citizens not currently working — the actionable "idle" figure. */
export const selectIdleCitizens = (s: GameStoreState): number => idleCitizens(s.game.world.city)

/** Citizens currently assigned to buildings. */
export const selectAssignedCitizens = (s: GameStoreState): number =>
  assignedCitizens(s.game.world.city)

/** Total housing capacity — the ceiling population grows toward. */
export const selectHousingCapacity = (s: GameStoreState): number =>
  housingCapacity(s.game.world.city, registry)

/** Total staffable slots across the city. */
export const selectJobCapacity = (s: GameStoreState): number =>
  jobCapacity(s.game.world.city, registry)

/** Unfilled job slots — an idle citizen has somewhere to go iff > 0. */
export const selectOpenJobs = (s: GameStoreState): number => openJobs(s.game.world.city, registry)

/** Whether to surface the idle-citizen prompt: idle citizens *and* open jobs both exist. */
export const selectHasStaffableWork = (s: GameStoreState): boolean =>
  hasStaffableWork(s.game.world.city, registry)

// ── Unlocks & land expansion (M4) ────────────────────────────────────────────
// All derived (no stored unlocked-set): a gate is a pure function of current state.
// Selectors return primitives so a row re-renders only when its gate/cost crosses.

/** Whether a building is currently unlocked (its data-driven requirements are met). */
export const selectBuildingUnlocked =
  (defId: string) =>
  (s: GameStoreState): boolean =>
    isBuildingUnlocked(defId, s.game.world.city, registry)

/** The unmet unlock requirements for a locked building, as one "🔒 …" label (empty when unlocked). */
export const selectUnmetRequirementsText =
  (defId: string) =>
  (s: GameStoreState): string =>
    unmetRequirements(defId, s.game.world.city, registry).join(' · ')

// ── Object-returning selectors: the memo they must go through ────────────────

/**
 * One-slot memo keyed on the city reference — sound because state updates immutably with
 * structural sharing (D2), so an unchanged city *is* the same object.
 *
 * Required, not an optimisation: zustand v5 reads through React's `useSyncExternalStore`,
 * which calls the selector as `getSnapshot` and compares by `Object.is`. A selector that
 * builds a **fresh object/array every call** therefore never converges — React re-renders
 * until it throws "Maximum update depth exceeded", blanking the screen. Primitive- and
 * branch-returning selectors (the rest of this file) are inherently safe; object-returning
 * ones must go through here.
 */
function memoOnCity<T>(compute: (city: CityState) => T): (s: GameStoreState) => T {
  let lastCity: CityState | undefined
  let lastResult: T
  return (s) => {
    const city = s.game.world.city
    if (city !== lastCity) {
      lastCity = city
      lastResult = compute(city)
    }
    return lastResult
  }
}

// ── Technology tree (M9) ─────────────────────────────────────────────────────

/**
 * The whole tech tree as per-node view models (status/cost/prereqs/effect). Recomputes once
 * per store update — the panel it feeds is only mounted while open, so this is off the hot
 * path (the HUD/board use narrow primitive selectors). The one sanctioned read of tech state.
 */
export const selectTechTree: (s: GameStoreState) => readonly TechNodeView[] = memoOnCity((city) =>
  techTreeView(city, registry),
)

/**
 * Whether any tech node is researchable right now — drives a "research available" badge.
 * Rides the memoised view (this one *is* on the hot path: the toggle renders every tick).
 */
export const selectHasResearchAvailable = (s: GameStoreState): boolean =>
  selectTechTree(s).some((n) => n.availability === 'available')

// ── Eras (M10) ───────────────────────────────────────────────────────────────

/** The current era's display name — a primitive, so the HUD chip re-renders only on an advance. */
export const selectEraName = (s: GameStoreState): string =>
  registry.findEra(s.game.world.city.era.currentId)?.name ?? ''

/**
 * Whether the Advancement Project can be commissioned right now — drives the "ready to advance"
 * affordance. A primitive, and on the hot path (the button renders every tick), so it is a direct
 * availability read rather than a slice of the full view model.
 */
export const selectCanAdvanceEra = (s: GameStoreState): boolean =>
  eraAvailability(s.game.world.city, registry) === 'available'

/**
 * The full era progress view (current era, next era, cost, condition checklist). Object-returning,
 * so it goes through the city memo — see `memoOnCity`. Feeds a panel that is only mounted while
 * open, so recomputing once per store update is off the hot path.
 */
export const selectEraProgress: (s: GameStoreState) => EraProgressView = memoOnCity((city) =>
  eraProgressView(city, registry),
)

// ── The Manage dashboard (M11) ───────────────────────────────────────────────
// Three object-returning reads behind the city memo, plus the badge count that reuses them.
// Every figure is derived from the same production/citizens/economy functions the sim runs —
// the dashboard displays the economy, it never computes a second one.

/**
 * The resource ledger in attention order: amount, cap, net rate, and a time-to-full/empty
 * forecast per resource, deficits first. Data-driven over the registry, so a new resource
 * appears with no code change.
 */
export const selectLedger: (s: GameStoreState) => readonly StorageForecast[] = memoOnCity((city) =>
  rankLedger(cityLedger(city, registry, spatial)),
)

/**
 * Every assignable/producing building with its staffing, output, status, and how much
 * throughput empty worker slots are costing. Returned *unsorted* (placement order): the sort
 * is view state, applied by the window, so changing the sort re-orders without recomputing
 * the economy.
 */
export const selectBuildingRows: (s: GameStoreState) => readonly BuildingRow[] = memoOnCity(
  (city) => buildingRows(city, registry, spatial),
)

/** The workforce panel's figures — the aggregate pool and where it can go. */
export interface WorkforceSummary {
  readonly population: number
  readonly assigned: number
  readonly idle: number
  readonly housingCapacity: number
  readonly jobCapacity: number
  readonly openJobs: number
}

/** Population, allocation, and headroom — all derived from staffing, never stored (§5.4). */
export const selectWorkforce: (s: GameStoreState) => WorkforceSummary = memoOnCity((city) => ({
  population: city.population,
  assigned: assignedCitizens(city),
  idle: idleCitizens(city),
  housingCapacity: housingCapacity(city, registry),
  jobCapacity: jobCapacity(city, registry),
  openJobs: openJobs(city, registry),
}))

/**
 * How many things want attention right now — the Manage tab's badge. A primitive, and on the
 * hot path (the switcher is mounted in every window), so it is built from the *memoised* ledger
 * and building rows above: when Manage is open the two reads are shared, and when it is closed
 * the badge is the only consumer. Counting the same arrays the window renders is also what
 * guarantees the badge and the list can never disagree.
 */
export const selectIssueCount = (s: GameStoreState): number =>
  countIssues(selectLedger(s), selectBuildingRows(s), selectHasStaffableWork(s))

/** Whether the player can expand the board right now (not maxed and affordable). */
export const selectCanExpandLand = (s: GameStoreState): boolean => canExpandLand(s.game.world.city)

/** Whether the board has reached its maximum size (no further expansion possible). */
export const selectBoardMaxed = (s: GameStoreState): boolean => isBoardMaxed(s.game.world.city)

/** The next land-expansion cost as a display string, or null when the board is maxed. */
export const selectLandExpansionCostText = (s: GameStoreState): string | null => {
  const cost = landExpansionCost(s.game.world.city)
  if (!cost) return null
  return Object.entries(cost)
    .map(([id, amount]) => `${amount} ${registry.findResource(id)?.name ?? id}`)
    .join(', ')
}

// ── "What should I do next?" advisor hint (M4) ───────────────────────────────

/** The contextual next-action hint text (stable primitive → re-renders only when advice changes). */
export const selectNextHintText = (s: GameStoreState): string =>
  nextHint(s.game.world.city, registry, spatial).text

/** The first-run onboarding step to teach, or null once the loop is learned (M6). */
export const selectOnboardingStep = (s: GameStoreState): OnboardingStep | null =>
  onboardingStep(s.game.world.city, registry)

// ── Derived board info (helpers, not store selectors) ────────────────────────
// Pure over a CityState; they pull registry + the cached spatial service so the UI
// and the sim compute placement/production the same way (one source of truth).

export interface EntityInfo {
  readonly entity: EntityState
  readonly name: string
  readonly terrain: string | undefined
  readonly production: readonly OutputBreakdown[]
  /** What this producer consumes (M7): a refined building's recipe inputs; empty for extractors. */
  readonly consumption: readonly InputBreakdown[]
  /** Why it is (not) running right now — producing / starved (which input) / unstaffed / inactive (M7). */
  readonly status: ProductionStatus
  /** Staffing (M3): assigned workers and the def's capacity. capacity 0 → not staffable. */
  readonly workers: number
  readonly workerCapacity: number
}

/** Everything the selection panel shows for one placed entity (§9.3 select→inspect). */
export function entityInfo(city: CityState, entityId: string): EntityInfo | null {
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return null
  const def = registry.findBuilding(entity.defId)
  const index = spatial.index(city.map, city.entities)
  return {
    entity,
    name: def?.name ?? entity.defId,
    terrain: index.terrainAt(entity.position.x, entity.position.y),
    production: entityProduction(entity, city, registry, spatial),
    consumption: entityConsumption(entity, city, registry, spatial),
    status: productionStatus(entity, city, registry, spatial),
    workers: entity.workers,
    workerCapacity: workforceCapacity(def),
  }
}

/** One building's contribution to a resource's flow: positive = produces it, negative = consumes it (M7). */
export interface ResourceContribution {
  readonly entityId: string
  readonly name: string
  readonly position: { readonly x: number; readonly y: number }
  /** Effective per-second this building adds (+) or draws (−) for the resource (post-modifier). */
  readonly amount: number
}

/**
 * Why a resource's net rate is what it is (§7.3 legibility): every building that
 * *produces* it (+) or *consumes* it as a recipe input (−, M7), plus the citizen food
 * drain, netting to the figure the HUD shows. Built entirely from `entityProduction` +
 * `entityConsumption` + `consumptionRates` — the *same* functions production and the HUD
 * rate use — so the breakdown can never drift from the applied rate. Pure; no new stored state.
 */
export interface ResourceBreakdownInfo {
  readonly resourceId: string
  readonly produced: number
  /** Total consumption (recipe draws + food) — kept so `net = produced − consumed`. */
  readonly consumed: number
  /** The citizen-food portion of consumption (0 for non-food) — the "Citizens eat" line. */
  readonly foodConsumed: number
  readonly net: number
  readonly contributions: readonly ResourceContribution[]
}

/** The per-building producers + consumers + food breakdown behind a resource's net rate (tap-a-resource legibility). */
export function resourceBreakdown(city: CityState, resourceId: string): ResourceBreakdownInfo {
  const contributions: ResourceContribution[] = []
  let produced = 0
  for (const entity of city.entities) {
    const name = registry.findBuilding(entity.defId)?.name ?? entity.defId
    for (const output of entityProduction(entity, city, registry, spatial)) {
      if (output.resourceId !== resourceId || output.effective <= 0) continue
      produced += output.effective
      contributions.push({
        entityId: entity.id,
        name,
        position: entity.position,
        amount: output.effective,
      })
    }
    // Refined producers that draw this resource show as negative rows — "what is consuming it" (M7).
    for (const input of entityConsumption(entity, city, registry, spatial)) {
      if (input.resourceId !== resourceId || input.effective <= 0) continue
      contributions.push({
        entityId: entity.id,
        name,
        position: entity.position,
        amount: -input.effective,
      })
    }
  }
  // Producers first (desc), then consumers (most-negative last) — a clean produce→consume ledger.
  contributions.sort((a, b) => b.amount - a.amount)

  // Total consumption (recipe + food) drives `net`; the recipe portion is already itemised as
  // negative contribution rows, so `foodConsumed` is the remainder shown as the "Citizens eat" line.
  const consumed = consumptionRates(city, registry, spatial)[resourceId] ?? 0
  const recipeConsumed = inputRates(city, registry, spatial)[resourceId] ?? 0
  const foodConsumed = consumed - recipeConsumed
  return { resourceId, produced, consumed, foodConsumed, net: produced - consumed, contributions }
}

export interface PlacementPreview {
  readonly placeability: Placeability
  /** What the building *would* produce if placed at (x, y) — the live adjacency preview. */
  readonly forecast: readonly OutputBreakdown[]
}

/**
 * The live placement preview for a hovered tile (§9.3): is it valid, and what would
 * the building produce there (its forest-adjacency forecast). Computed from a
 * hypothetical entity at (x, y) using the same modifier path production uses.
 */
export function placementPreview(
  city: CityState,
  defId: string,
  x: number,
  y: number,
): PlacementPreview {
  const placeability = canPlace(city, defId, x, y, registry, spatial)
  // Forecast at *full* staffing so the preview shows the building's rated output +
  // adjacency (a just-placed building has 0 workers, which would read as 0 — M3).
  const workers = workforceCapacity(registry.findBuilding(defId))
  const hypothetical: EntityState = { id: '__preview__', defId, position: { x, y }, workers }
  return { placeability, forecast: entityProduction(hypothetical, city, registry, spatial) }
}

/** The live move preview for a hovered tile: is it a valid target, and the forecast there. */
export function movePreview(
  city: CityState,
  entityId: string,
  x: number,
  y: number,
): PlacementPreview {
  const placeability = canMove(city, entityId, x, y, registry, spatial)
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return { placeability, forecast: [] }
  const hypothetical: EntityState = { ...entity, position: { x, y } }
  return { placeability, forecast: entityProduction(hypothetical, city, registry, spatial) }
}
