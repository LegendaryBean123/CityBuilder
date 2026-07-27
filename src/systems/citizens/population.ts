// Population dynamics (M3): the food sink and the growth/decline loop, run as a
// tick step *after* production (produce → consume → grow) so a farm's output this
// tick can feed citizens this tick. Pure over CityState — the live loop and offline
// replay share this exact code path, so "food consumed while away" needs no second
// implementation.
//
// The loop has two gates (MVP): every citizen drains food continuously (idle
// included); population grows toward housing capacity on a food surplus and
// declines under famine or overcrowding. Decline never crosses the housing-derived
// floor (D12) — combined with the always-available tap-gather, recovery is always
// possible, so there is no unrecoverable death spiral.

import type { CityState } from '../../types/state'
import type { PopulationChangedEvent, ResourceConsumedEvent, SimEvent } from '../../types/events'
import type { ContentRegistry } from '../../engine/registry/registry'
import { FOOD } from '../../content/resources'
import { addResource } from '../economy/economy'
import {
  DECLINE_SECONDS,
  FOOD_PER_CITIZEN,
  GROWTH_SECONDS,
  housingCapacity,
  populationFloor,
  reconcileWorkers,
} from './citizens'

/** Food demanded per second by the whole population (idle included). Drives the HUD net rate. */
export function foodConsumptionRate(city: CityState): number {
  return city.population * FOOD_PER_CITIZEN
}

export interface PopulationResult {
  readonly city: CityState
  /** Births/deaths this tick, plus any `workerAssignmentChanged` from decline reconciliation. */
  readonly events: readonly SimEvent[]
}

/** Move `value` toward 0 by at most `by` (settle the accumulator at a stable equilibrium). */
function towardZero(value: number, by: number): number {
  if (value > 0) return Math.max(0, value - by)
  if (value < 0) return Math.min(0, value + by)
  return 0
}

/**
 * Advance the population by `dt` seconds: drain food for every citizen, then
 * integrate food/housing pressure into the growth accumulator and apply any births
 * or deaths it crosses. Deaths never breach the floor (D12); after a decline,
 * workers are reconciled so the pool invariant (Σ workers ≤ population) holds.
 */
export function resolvePopulation(
  city: CityState,
  dt: number,
  registry: ContentRegistry,
): PopulationResult {
  // 1. Food drain (idle included). Consume only what's available; the shortfall is
  //    what makes `fed` false and tips the city into decline.
  const demand = city.population * FOOD_PER_CITIZEN * dt
  const available = city.resources[FOOD]?.amount ?? 0
  const consumed = Math.min(demand, available)
  let next = consumed > 0 ? addResource(city, FOOD, -consumed) : city
  const fed = demand <= available + 1e-9
  // The food sink is a resource draw like any recipe input — evented so the stats backbone
  // (M8) counts citizen consumption beside producer consumption without polling the ledger.
  const foodConsumed: ResourceConsumedEvent[] =
    consumed > 0 ? [{ type: 'resourceConsumed', resourceId: FOOD, amount: consumed }] : []

  // 2. Integrate pressure into the growth accumulator.
  const cap = housingCapacity(next, registry)
  const floor = populationFloor(next, registry)
  let growth = next.growth
  if (!fed) {
    growth -= dt // famine overrides everything → decline
  } else if (next.population < cap) {
    growth += dt // fed with housing room → grow
  } else if (next.population > cap) {
    growth -= dt // fed but over housing capacity → decline toward the cap
  } else {
    growth = towardZero(growth, dt) // fed and exactly at cap → stable
  }

  // 3. Apply births/deaths on threshold crossings, bounded by cap (above) and floor.
  let population = next.population
  const events: PopulationChangedEvent[] = []
  while (growth >= GROWTH_SECONDS && population < cap) {
    population += 1
    growth -= GROWTH_SECONDS
    events.push({ type: 'populationChanged', delta: 1, population })
  }
  while (growth <= -DECLINE_SECONDS && population > floor) {
    population -= 1
    growth += DECLINE_SECONDS
    events.push({ type: 'populationChanged', delta: -1, population })
  }

  // Bound the accumulator so a long famine (pinned at the floor) or a long surplus
  // (pinned at the cap) can't bank arbitrary pressure — recovery stays responsive.
  growth = Math.max(-DECLINE_SECONDS, Math.min(GROWTH_SECONDS, growth))

  next = { ...next, population, growth }
  // A decline can leave more workers assigned than citizens remain — free the excess,
  // emitting a workerAssignmentChanged per building that shed workers (no longer silent).
  const reconciled = reconcileWorkers(next)
  return { city: reconciled.city, events: [...foodConsumed, ...events, ...reconciled.events] }
}
