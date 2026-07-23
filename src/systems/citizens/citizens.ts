// Citizens system (§3.7, M3) — the labour axis and the population loop. Owns the
// aggregate citizen pool and the rules that change it: staffing (assign/unassign),
// per-citizen food drain, and food/housing-gated growth & decline. Pure over
// CityState (no React, no wall-clock, no randomness) — same state + inputs → next
// state, so the live loop and offline replay share this one code path.
//
// The pool is *aggregate counts*, not individual citizen sims (GDD §44): `population`
// is stored; `assigned` and `idle` are derived here (never stored) so they can never
// drift from the buildings' actual staffing. Staffing effectiveness reaches
// production as a modifier source (systems/citizens/staffing), not bespoke math.

import type { BuildingDef } from '../../types/content'
import type { CityState, EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { WorkerAssignmentChangedEvent } from '../../types/events'

// ── Tuning (subject to balance) ──────────────────────────────────────────────

/** [tuning] Founding citizens: enough to staff the first producer before any House. */
export const STARTING_POPULATION = 3

/** [tuning] Per-citizen food drain, idle included (MVP: 0.1 Food/s). Continuous pressure. */
export const FOOD_PER_CITIZEN = 0.1

/** [tuning] Seconds of food surplus (with housing room) to add one citizen. */
export const GROWTH_SECONDS = 15

/** [tuning] Seconds of famine/overcrowding to lose one citizen. Slower than growth → forgiving. */
export const DECLINE_SECONDS = 20

/** [tuning] The bootstrap floor: population never hits 0, so recovery is always possible (D12). */
export const BOOTSTRAP_FLOOR = 1

// ── Content helpers (read what the def *says*, no id branches) ────────────────

/** The workforce capacity a building def offers, or 0 if it has no workforce component. */
export function workforceCapacity(def: BuildingDef | undefined): number {
  if (!def) return 0
  for (const c of def.components) if (c.kind === 'workforce') return c.capacity
  return 0
}

/** The housing capacity a building def offers, or 0 if it has no housing component. */
export function housingCapacityOf(def: BuildingDef | undefined): number {
  if (!def) return 0
  for (const c of def.components) if (c.kind === 'housing') return c.capacity
  return 0
}

// ── Derived pool figures (never stored — §5.4) ───────────────────────────────

/** Total workers currently assigned across all placed buildings. */
export function assignedCitizens(city: CityState): number {
  let n = 0
  for (const e of city.entities) n += e.workers
  return n
}

/** Citizens not currently working — the actionable "idle" state that drives the prompt. */
export function idleCitizens(city: CityState): number {
  return city.population - assignedCitizens(city)
}

/** Total housing capacity (Σ housing.capacity over placed buildings) — the growth ceiling. */
export function housingCapacity(city: CityState, registry: ContentRegistry): number {
  let cap = 0
  for (const e of city.entities) cap += housingCapacityOf(registry.findBuilding(e.defId))
  return cap
}

/** Total staffable slots (Σ workforce.capacity over placed buildings). */
export function jobCapacity(city: CityState, registry: ContentRegistry): number {
  let cap = 0
  for (const e of city.entities) cap += workforceCapacity(registry.findBuilding(e.defId))
  return cap
}

/** Open (unfilled) job slots across the city — an idle citizen has somewhere to go iff > 0. */
export function openJobs(city: CityState, registry: ContentRegistry): number {
  return jobCapacity(city, registry) - assignedCitizens(city)
}

/**
 * The housing-derived population floor (D12, anti-death-spiral): decline never
 * crosses it, so the workforce can never be wiped out and — combined with the
 * always-available tap-gather — recovery is always possible. Scales with housing
 * (keep more of a larger city through a famine) but never below BOOTSTRAP_FLOOR.
 */
export function populationFloor(city: CityState, registry: ContentRegistry): number {
  return Math.max(BOOTSTRAP_FLOOR, Math.floor(housingCapacity(city, registry) / 2))
}

/** Whether an idle citizen has any open job to fill — the idle-prompt condition. */
export function hasStaffableWork(city: CityState, registry: ContentRegistry): boolean {
  return idleCitizens(city) > 0 && openJobs(city, registry) > 0
}

// ── Staffing ops (intent appliers — the write path for assign/unassign) ──────

export interface StaffingResult {
  readonly city: CityState
  /** Whether the op changed staffing; false → city returned unchanged (identity preserved). */
  readonly ok: boolean
}

/** Replace one entity by id, preserving city identity when the mapper is a no-op. */
function withEntity(
  city: CityState,
  entityId: string,
  map: (e: EntityState) => EntityState,
): StaffingResult {
  const idx = city.entities.findIndex((e) => e.id === entityId)
  if (idx < 0) return { city, ok: false }
  const current = city.entities[idx]
  const next = map(current)
  if (next === current) return { city, ok: false }
  const entities = city.entities.slice()
  entities[idx] = next
  return { city: { ...city, entities }, ok: true }
}

/**
 * Assign one idle citizen to `entityId`'s next open slot. Rejected (city unchanged)
 * when the building doesn't exist, has no workforce component, is already full
 * (prevents over-assignment), or there are no idle citizens (prevents assigning a
 * citizen who doesn't exist — the two hard requirements from the milestone).
 */
export function assignWorker(
  city: CityState,
  entityId: string,
  registry: ContentRegistry,
): StaffingResult {
  if (idleCitizens(city) <= 0) return { city, ok: false }
  return withEntity(city, entityId, (e) => {
    const cap = workforceCapacity(registry.findBuilding(e.defId))
    if (e.workers >= cap) return e // full (also covers no-workforce: cap 0)
    return { ...e, workers: e.workers + 1 }
  })
}

/** Free one worker from `entityId` back to the idle pool. No-op if it has none. */
export function unassignWorker(city: CityState, entityId: string): StaffingResult {
  return withEntity(city, entityId, (e) => (e.workers > 0 ? { ...e, workers: e.workers - 1 } : e))
}

export interface ReconcileResult {
  readonly city: CityState
  /**
   * One `workerAssignmentChanged` per building that shed workers (delta = −dropped).
   * Empty when nothing needed unassigning. Surfacing these closes the M3 "silent
   * unstaffing" gap: a famine that frees workers is now visible to event subscribers
   * (M8 stats) instead of quietly mutating `workers`. `delta` here can be < −1 (a
   * decline can drop several from one building at once).
   */
  readonly events: readonly WorkerAssignmentChangedEvent[]
}

/**
 * Ensure `Σ workers ≤ population` after a decline: if citizens were lost while
 * fully employed, unassign from placed buildings in array order until the pool
 * balances. Deterministic; returns the same city (and no events) when nothing needs
 * unassigning. Each building that loses workers emits a `workerAssignmentChanged`.
 */
export function reconcileWorkers(city: CityState): ReconcileResult {
  let excess = assignedCitizens(city) - city.population
  if (excess <= 0) return { city, events: [] }

  const entities: EntityState[] = []
  const events: WorkerAssignmentChangedEvent[] = []
  for (const e of city.entities) {
    if (excess > 0 && e.workers > 0) {
      const drop = Math.min(e.workers, excess)
      excess -= drop
      entities.push({ ...e, workers: e.workers - drop })
      events.push({ type: 'workerAssignmentChanged', entityId: e.id, delta: -drop })
    } else {
      entities.push(e)
    }
  }
  return events.length > 0 ? { city: { ...city, entities }, events } : { city, events: [] }
}
