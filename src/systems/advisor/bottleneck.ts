// Bottleneck classification & ranking (M11) — the Manage window's self-prioritising layer.
//
// The advisor next door already answers "what is the single binding constraint?" (M4, D17).
// This module generalises the same idea to a *ranked list*: which resources are in trouble,
// which buildings are underperforming, and in what order they deserve attention. It lives
// beside `nextHint` because it is the same job at a different granularity — a read-only
// composer over public system reads (production, citizens, storage), never a mutator, pure
// over CityState.
//
// Why the dashboard needs this: GDD §18 calls sort-by-bottleneck and the "issues only" filter
// the *key minimalism move* for the densest screen — the data prioritises itself so the player
// drills in rather than parses a spreadsheet (Risk 4). None of it invents a number: an issue is
// a predicate over figures the sim already produces, and every rate below comes from
// `entityProduction`, i.e. the same modifier stack production runs on.

import type { CityState, EntityState, GridPosition } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { entityProduction, productionStatus, type ProductionStatus } from '../production/production'
import { idleCitizens, openJobs, workforceCapacity } from '../citizens/citizens'
import { cityLedger, RATE_EPSILON, type StorageForecast } from '../economy/storage'

/**
 * [tuning] A store this full with a positive net rate is about to waste production — the
 * amber "capping" signal (GDD §18). Below it, filling up is simply progress.
 */
export const CAPPING_FRACTION = 0.95

// ── Resource issues ──────────────────────────────────────────────────────────

/** What is wrong with a resource: it is draining, or it is filling up and about to overflow. */
export type ResourceIssue = 'deficit' | 'wasting'

/**
 * The issue a forecast represents, or null when the resource is fine. Deliberately narrow
 * (M11 Q4): only states the player can act on *now*. A resource merely filling up is not a
 * problem until it is about to spill.
 */
export function resourceIssue(forecast: StorageForecast): ResourceIssue | null {
  if (forecast.netRate < -RATE_EPSILON) return 'deficit'
  if (forecast.netRate > RATE_EPSILON && forecast.fillFraction >= CAPPING_FRACTION) return 'wasting'
  return null
}

/**
 * The ledger in attention order: what is running out first, then what is about to overflow,
 * then everything healthy in content order. This ordering is fixed rather than player-chosen —
 * the ledger's job is to put the problem on top, and a sort control on both panels would be
 * two ways to ask the same question.
 */
export function rankLedger(rows: readonly StorageForecast[]): readonly StorageForecast[] {
  const klass = (row: StorageForecast): number => {
    const issue = resourceIssue(row)
    return issue === 'deficit' ? 0 : issue === 'wasting' ? 1 : 2
  }
  // `sort` is stable in every engine we target, so equal-class rows keep content order (D6).
  return rows.slice().sort((a, b) => {
    const byClass = klass(a) - klass(b)
    if (byClass !== 0) return byClass
    // Within the deficits, the one that runs dry soonest is the most urgent.
    return (a.secondsToEmpty ?? Infinity) - (b.secondsToEmpty ?? Infinity)
  })
}

// ── Building rows ────────────────────────────────────────────────────────────

/**
 * How healthy one building is, ordered by how much it costs the player to ignore:
 * `starved` (a chain upstream has failed) → `unstaffed` (producing nothing at all) →
 * `understaffed` (producing below its rating) → `healthy`. `inactive` covers a staffable
 * building with no recipe, which no current content has but the type must admit.
 */
export type BuildingHealth = 'starved' | 'unstaffed' | 'understaffed' | 'healthy' | 'inactive'

/** Urgency weight per health class — the primary sort key. Higher sorts first. */
const URGENCY: Record<BuildingHealth, number> = {
  starved: 4,
  unstaffed: 3,
  understaffed: 2,
  healthy: 1,
  inactive: 0,
}

/** One assignable/producing building, as the Manage list shows it. */
export interface BuildingRow {
  readonly entityId: string
  readonly defId: string
  readonly name: string
  readonly position: GridPosition
  readonly workers: number
  readonly capacity: number
  /** Current per-second output by resource, straight off the modifier stack. */
  readonly outputs: readonly { readonly resourceId: string; readonly effective: number }[]
  /** Total current output per second across resources — the list's "output" sort key. */
  readonly output: number
  readonly status: ProductionStatus
  readonly health: BuildingHealth
  /**
   * Output per second this building is *not* making because of empty worker slots: its
   * fully-staffed potential minus what it makes now. Computed by running the same
   * `entityProduction` over a hypothetical fully-staffed copy — the technique the placement
   * preview already uses — so the figure is the stack's answer, not an estimate.
   */
  readonly throughputLost: number
  /** Current ÷ potential output in [0, 1]; 1 for a fully staffed or unstaffable building. */
  readonly efficiency: number
  /** Whether this row is an "issue" for the filter: starved or completely unstaffed (M11 Q4). */
  readonly hasIssue: boolean
}

/** Sum the effective per-second output across a producer's outputs. */
function totalOutput(outputs: readonly { readonly effective: number }[]): number {
  let sum = 0
  for (const o of outputs) sum += o.effective
  return sum
}

/** The health class for one entity, from the same status the selection panel shows. */
function healthOf(status: ProductionStatus, workers: number, capacity: number): BuildingHealth {
  if (status.state === 'inactive') return 'inactive'
  if (status.state === 'unstaffed') return 'unstaffed'
  if (status.state === 'starved') return 'starved'
  if (capacity > 0 && workers < capacity) return 'understaffed'
  return 'healthy'
}

/** Build one row for a placed entity that produces something or offers work. */
function buildingRow(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): BuildingRow | null {
  const def = registry.findBuilding(entity.defId)
  if (!def) return null

  const capacity = workforceCapacity(def)
  const outputs = entityProduction(entity, city, registry, spatial).map((o) => ({
    resourceId: o.resourceId,
    effective: o.effective,
  }))
  // The list is the *assignable* buildings (GDD §18): a House or Market has neither work to
  // give nor a rate to report, so it would be a row of dashes. It stays inspectable on the
  // board, where its aura and coverage are the thing worth seeing.
  if (outputs.length === 0 && capacity === 0) return null

  const output = totalOutput(outputs)
  // Potential = the same recipe through the same modifiers, with every slot filled. Staffing
  // is a modifier source (D13), so this needs no bespoke "×workers/cap" math — it is simply
  // what the stack returns for a fully-staffed copy of this building on this tile.
  const potential =
    capacity > 0 && entity.workers < capacity
      ? totalOutput(entityProduction({ ...entity, workers: capacity }, city, registry, spatial))
      : output
  const status = productionStatus(entity, city, registry, spatial)
  const health = healthOf(status, entity.workers, capacity)

  return {
    entityId: entity.id,
    defId: entity.defId,
    name: def.name,
    position: entity.position,
    workers: entity.workers,
    capacity,
    outputs,
    output,
    status,
    health,
    throughputLost: Math.max(0, potential - output),
    efficiency: potential > 0 ? output / potential : 1,
    hasIssue: health === 'starved' || health === 'unstaffed',
  }
}

/** Every assignable/producing building in the city, in placement order. */
export function buildingRows(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): readonly BuildingRow[] {
  const rows: BuildingRow[] = []
  for (const entity of city.entities) {
    const row = buildingRow(entity, city, registry, spatial)
    if (row) rows.push(row)
  }
  return rows
}

/** How the building list is ordered. `bottleneck` is the default — problems rise to the top. */
export type BuildingSort = 'bottleneck' | 'output' | 'name'

/**
 * Order the building list. `bottleneck` ranks by health class, breaking ties on how much
 * output is being lost — so between two unstaffed buildings, the one costing you more comes
 * first. `output` and `name` are the plain alternatives for a player who is browsing rather
 * than triaging.
 */
export function sortBuildingRows(
  rows: readonly BuildingRow[],
  sort: BuildingSort,
): readonly BuildingRow[] {
  const sorted = rows.slice()
  if (sort === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name))
  } else if (sort === 'output') {
    sorted.sort((a, b) => b.output - a.output)
  } else {
    sorted.sort(
      (a, b) =>
        URGENCY[b.health] - URGENCY[a.health] ||
        b.throughputLost - a.throughputLost ||
        a.name.localeCompare(b.name),
    )
  }
  return sorted
}

// ── City-level issue count (the Manage tab's attention badge) ────────────────

/**
 * How many things currently want attention: each resource in deficit or about to overflow,
 * each starved or unstaffed building, plus idle citizens with somewhere to go. This is the
 * number behind the window switcher's badge, so the player learns there is a problem without
 * opening the dashboard to look for one (GDD §16 attention badges).
 *
 * Takes the already-derived rows rather than a city, so the frame's badge and the Manage
 * window count the *same* arrays instead of each rebuilding them — the badge can never
 * disagree with the list it is advertising, and an always-mounted badge costs no extra
 * modifier work per tick.
 */
export function countIssues(
  ledger: readonly StorageForecast[],
  rows: readonly BuildingRow[],
  idleLabour: boolean,
): number {
  let count = 0
  for (const row of ledger) if (resourceIssue(row) !== null) count++
  for (const row of rows) if (row.hasIssue) count++
  if (idleLabour) count++
  return count
}

/** `countIssues` straight from a city — the convenience form for tests and headless callers. */
export function issueCount(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): number {
  return countIssues(
    cityLedger(city, registry, spatial),
    buildingRows(city, registry, spatial),
    idleCitizens(city) > 0 && openJobs(city, registry) > 0,
  )
}
