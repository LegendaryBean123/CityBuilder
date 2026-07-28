// The statistics aggregator (M8, §3.16): a pure reducer that folds a tick's domain events
// into the rolled-up `StatAggregates`. This is the persisted half of the stats backbone (D3).
//
// It is *read-only over the simulation* (D7): its sole input is the event stream + dt, it
// writes only the `stats` slices, and no other system ever reads those slices — so statistics
// can never influence the sim or its determinism. Running it as a tick step (see the pipeline)
// rather than a bus subscriber is deliberate: offline replay threads real ticks but never
// publishes to the bus, and D3/§6.8 persist the aggregates *in state*; a tick-step fold makes
// live play, offline replay, and the determinism test accrue identically (same events ⇒ same
// aggregate), which a bus-only subscriber could not.
//
// Additive by construction: a new metric is a new field here + a new case below — no migration
// (tolerant loading defaults the field on old saves).

import type { GameState } from '../../types/state'
import type { SimEvent } from '../../types/events'
import type { StatAggregates, StatTotals, StatPeaks } from '../../types/stats'

const EMPTY_TOTALS: StatTotals = {
  produced: {},
  consumed: {},
  gathered: {},
  buildingsBought: 0,
  buildingsPlaced: 0,
  buildingsMoved: 0,
  buildingsRemoved: 0,
  landExpansions: 0,
  births: 0,
  deaths: 0,
  workersAssigned: 0,
  workersUnassigned: 0,
  techsResearched: 0,
}

const EMPTY_PEAKS: StatPeaks = { population: 0, producedPerTick: 0 }

/** A zeroed aggregate — the starting point for a fresh run and a fresh lifetime. */
export function emptyStats(): StatAggregates {
  return { ticks: 0, totals: EMPTY_TOTALS, peaks: EMPTY_PEAKS, eraTicks: {} }
}

/** A finite number, or the fallback for anything else (NaN/Infinity/non-number → default). */
function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** Keep only finite-number values from a saved per-resource total map (drop junk keys). */
function hydrateTotalsMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (value && typeof value === 'object') {
    for (const [id, amount] of Object.entries(value as Record<string, unknown>)) {
      if (typeof amount === 'number' && Number.isFinite(amount)) out[id] = amount
    }
  }
  return out
}

/**
 * Tolerantly rebuild a `StatAggregates` from possibly-partial saved data (§8.3 "ignore
 * unknown, default missing"): a pre-M8 save has no stats → a zeroed aggregate; a newer save
 * has each field validated and any missing one defaulted. Purely additive, so no save-version
 * bump or migration is needed — this is the hydration wiring the tolerant loader calls.
 */
export function hydrateStats(data: unknown): StatAggregates {
  if (!data || typeof data !== 'object') return emptyStats()
  const raw = data as Partial<StatAggregates>
  const t = (raw.totals ?? {}) as Partial<StatTotals>
  const p = (raw.peaks ?? {}) as Partial<StatPeaks>
  const eraTicks = hydrateTotalsMap(raw.eraTicks)
  return {
    ticks: num(raw.ticks, 0),
    totals: {
      produced: hydrateTotalsMap(t.produced),
      consumed: hydrateTotalsMap(t.consumed),
      gathered: hydrateTotalsMap(t.gathered),
      buildingsBought: num(t.buildingsBought, 0),
      buildingsPlaced: num(t.buildingsPlaced, 0),
      buildingsMoved: num(t.buildingsMoved, 0),
      buildingsRemoved: num(t.buildingsRemoved, 0),
      landExpansions: num(t.landExpansions, 0),
      births: num(t.births, 0),
      deaths: num(t.deaths, 0),
      workersAssigned: num(t.workersAssigned, 0),
      workersUnassigned: num(t.workersUnassigned, 0),
      techsResearched: num(t.techsResearched, 0),
    },
    peaks: {
      population: num(p.population, 0),
      producedPerTick: num(p.producedPerTick, 0),
    },
    eraTicks,
  }
}

/** Add `amount` to `map[id]` immutably (treating a missing key as 0). */
function addTo(map: Record<string, number>, id: string, amount: number): void {
  map[id] = (map[id] ?? 0) + amount
}

/**
 * Fold one tick's `events` (+ `dt`) into `prev`, returning the next aggregate. Pure: same
 * inputs ⇒ same output. Returns `prev` unchanged (identity preserved for structural sharing)
 * when the tick recorded nothing — an intent-only dt = 0 dispatch that produced no events, or
 * an empty tick. `dt > 0` is what counts as a whole tick for `ticks` and the per-tick peak;
 * dt = 0 dispatches still accrue their event totals (a placed building counts immediately).
 */
export function accrueEvents(
  prev: StatAggregates,
  events: readonly SimEvent[],
  dt: number,
  eraId?: string,
): StatAggregates {
  const isTick = dt > 0
  if (!isTick && events.length === 0) return prev

  const produced = { ...prev.totals.produced }
  const consumed = { ...prev.totals.consumed }
  const gathered = { ...prev.totals.gathered }
  let { buildingsBought, buildingsPlaced, buildingsMoved, buildingsRemoved } = prev.totals
  let { landExpansions, births, deaths, workersAssigned, workersUnassigned } = prev.totals
  let { techsResearched } = prev.totals
  let peakPopulation = prev.peaks.population

  let producedThisTick = 0
  for (const event of events) {
    switch (event.type) {
      case 'resourceProduced':
        addTo(produced, event.resourceId, event.amount)
        producedThisTick += event.amount
        break
      case 'resourceConsumed':
        addTo(consumed, event.resourceId, event.amount)
        break
      case 'resourceGathered':
        addTo(gathered, event.resourceId, event.amount)
        break
      case 'buildingBought':
        buildingsBought += 1
        break
      case 'buildingPlaced':
        buildingsPlaced += 1
        break
      case 'buildingMoved':
        buildingsMoved += 1
        break
      case 'buildingRemoved':
        buildingsRemoved += 1
        break
      case 'landExpanded':
        landExpansions += 1
        break
      case 'populationChanged':
        if (event.delta > 0) births += event.delta
        else deaths += -event.delta
        if (event.population > peakPopulation) peakPopulation = event.population
        break
      case 'workerAssignmentChanged':
        if (event.delta > 0) workersAssigned += event.delta
        else workersUnassigned += -event.delta
        break
      case 'techUnlocked':
        techsResearched += 1
        break
      case 'eraAdvanced':
        // The era transition itself needs no counter: `eraTicks` below already records how long
        // the run spent in each era, and the *current* era is state, not a statistic. The case
        // exists so the exhaustiveness guard keeps proving every event kind was considered.
        break
      case 'tick':
        // Heartbeat: the whole-tick *count* comes from dt, but the carried population is the
        // peak-population source (an event, so peak is right even with no births/deaths).
        if (event.population > peakPopulation) peakPopulation = event.population
        break
      default: {
        const _never: never = event
        void _never
      }
    }
  }

  return {
    ticks: prev.ticks + (isTick ? 1 : 0),
    totals: {
      produced,
      consumed,
      gathered,
      buildingsBought,
      buildingsPlaced,
      buildingsMoved,
      buildingsRemoved,
      landExpansions,
      births,
      deaths,
      workersAssigned,
      workersUnassigned,
      techsResearched,
    },
    peaks: {
      population: peakPopulation,
      producedPerTick: Math.max(prev.peaks.producedPerTick, producedThisTick),
    },
    // Era timing (D3's reserved seam, filled by M10): attribute this whole tick to the era in
    // force. Only real (dt > 0) ticks count, so intent-only dispatches don't inflate the figure,
    // and the record stays sparse (an era with no time is simply absent). This is the "time per
    // era" pacing measurement M17's balance pass reads.
    eraTicks:
      isTick && eraId
        ? { ...prev.eraTicks, [eraId]: (prev.eraTicks[eraId] ?? 0) + 1 }
        : prev.eraTicks,
  }
}

/**
 * Fold this tick's events into *both* the per-run (`CityState.stats`) and lifetime
 * (`MetaState.stats`) aggregates from the one reducer, returning the next `GameState`. Only the
 * `stats` slices are ever touched — every other branch keeps its identity, and the whole
 * `GameState` identity is preserved when nothing was recorded (structural sharing, D2). This is
 * the sole writer of the stats slices; the sim never reads them back.
 */
export function accrueStats(state: GameState, events: readonly SimEvent[], dt: number): GameState {
  // The era this tick is credited to (M10). Read from state *after* the intent step, so the tick
  // on which the player advances is the first tick of the new era — the era's clock starts when
  // its rules do, which is what makes `eraTicks` a truthful "how long did that era last".
  const eraId = state.world.city.era.currentId
  const nextRun = accrueEvents(state.world.city.stats, events, dt, eraId)
  const nextLifetime = accrueEvents(state.meta.stats, events, dt, eraId)
  if (nextRun === state.world.city.stats && nextLifetime === state.meta.stats) return state
  return {
    ...state,
    meta: { ...state.meta, stats: nextLifetime },
    world: { ...state.world, city: { ...state.world.city, stats: nextRun } },
  }
}
