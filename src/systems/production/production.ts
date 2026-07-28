// Production system (§3.4): each producer runs a *recipe* — it turns inputs into
// outputs at a rate shaped by the modifier stack. M2 gave it its first modifier
// source (forest adjacency); M4 added the Market aura and M3 staffing; M7 adds the
// left side of the recipe — **inputs** — turning the extractor-only economy into
// production *chains* (Wood → Planks → Tools). The base rates still flow through
// `applyModifiers` exactly as before; inputs are just another data-driven flow the
// *same* modifiers scale, so a boosted Sawmill consumes and produces proportionally
// more (the recipe ratio is invariant under modifiers). No chain-specific branch —
// a producer with `inputs` is refined, one without is a raw extractor, and the loop
// below reads both generically (D23).
//
// Two views coexist, deliberately separated:
//   • *Capacity* (potential) — `entityProduction`/`entityConsumption`/`productionRates`/
//     `inputRates`: what a producer *would* make/draw at full throughput given its
//     placement + staffing. Pure over (map, entities), so it memoises on identity and
//     the HUD rate arrows never drift from what production applies.
//   • *Actual* (this tick) — `resolveProduction`: capacity throttled by whether the
//     inputs are actually in the ledger (starvation). Reads the live balances, so it
//     is never memoised.
// The split is what keeps the hot read-path O(1) while starvation stays exact.
//
// Returns the next city plus the resource-produced events, so the caller (the tick
// pipeline) can emit them for subscribers. Pure over CityState.

import type {
  CityState,
  EntityState,
  EraState,
  MapState,
  ResearchState,
  ResourceLedger,
} from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import type { ResourceProducedEvent, ResourceConsumedEvent } from '../../types/events'
import type { ResourceFlow } from '../../types/content'
import { applyModifiers, type Modifier } from '../../engine/modifiers/modifierStack'
import { adjacencyModifiers } from '../placement/adjacency'
import { marketModifiers } from '../placement/market'
import { zoningModifiers } from '../placement/zoning'
import { staffingModifiers } from '../citizens/staffing'
import { techModifiers } from '../tech/techModifiers'
import { workforceCapacity } from '../citizens/citizens'
import { addResource } from '../economy/economy'
import { clamp } from '../../utils/math'

export interface ProductionResult {
  readonly city: CityState
  /**
   * The resource flows this tick: one `resourceProduced` per output applied and one
   * `resourceConsumed` per input drawn (M7 recipes). The pipeline re-emits them for
   * subscribers; the stats backbone (M8) folds both sides into produced/consumed totals.
   */
  readonly events: readonly (ResourceProducedEvent | ResourceConsumedEvent)[]
}

/**
 * One recipe flow's base and effective (post-modifier) per-second rate, with its
 * causes. The same shape describes an output *and* an input — both are recipe flows
 * scaled by the identical modifier set — so the "why is this number" panel reads
 * them uniformly.
 */
export interface FlowBreakdown {
  readonly resourceId: string
  readonly base: number
  readonly effective: number
  readonly modifiers: readonly Modifier[]
}
/** Back-compat alias: an output flow (the name callers used before M7 added inputs). */
export type OutputBreakdown = FlowBreakdown
/** An input flow a producer consumes each second (M7). */
export type InputBreakdown = FlowBreakdown

/** Both sides of a producer's recipe plus the shared modifier set (computed once). */
interface EntityFlows {
  readonly modifiers: readonly Modifier[]
  readonly inputs: readonly FlowBreakdown[]
  readonly outputs: readonly FlowBreakdown[]
}

/**
 * The live modifier sources for one producer, each a distinct `type` so the stack sums
 * within a type and multiplies across (D4): terrain adjacency (D11), the Market/Town Hall
 * radius aura (D14), staffing (P1), unlocked technology (D25), and zoning (D27). Where it
 * sits, what covers it, who it sits *beside*, how staffed it is, and what the city has
 * researched all shape throughput — composed, never special-cased. The same set scales inputs
 * and outputs, so the recipe ratio is invariant.
 *
 * Five sources, one list, zero formula edits since M2: this is the modifier stack paying for
 * itself. Every one of them arrived as an addition here.
 */
function producerModifiers(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Modifier[] {
  return [
    ...adjacencyModifiers(entity, city, registry, spatial),
    ...marketModifiers(entity, city, registry),
    // The M10 zoning source: signed bonuses/penalties from *neighbouring buildings*, each rule
    // gated by a Requirement so an era can switch a whole family of them on at once (D27).
    ...zoningModifiers(entity, city, registry, spatial),
    ...staffingModifiers(entity, registry),
    // The M9 tech source: placement-agnostic, keyed on unlocked nodes + what this building
    // produces. A new `type:'tech'` factor, so it composes multiplicatively with the placement
    // bonuses through the D4 stack (§3.13 "a global effect = a modifier source").
    ...techModifiers(entity, city, registry),
  ]
}

/** Map raw recipe flows to breakdowns through the modifier stack (the one place base→effective happens). */
function mapFlows(flows: readonly ResourceFlow[], modifiers: readonly Modifier[]): FlowBreakdown[] {
  return flows.map((f) => ({
    resourceId: f.resourceId,
    base: f.ratePerSec,
    effective: applyModifiers(f.ratePerSec, modifiers),
    modifiers,
  }))
}

/**
 * The full recipe breakdown for one placed entity — inputs, outputs, and the modifier
 * set behind both — or null when the entity is not a producer (House, Market, Town Hall).
 * A building may hold several producer components; their inputs/outputs are concatenated.
 * The single source both `resolveProduction` and the capacity reads derive from, so they
 * can never disagree.
 */
function entityFlows(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): EntityFlows | null {
  const def = registry.findBuilding(entity.defId)
  if (!def) return null

  const inputsRaw: ResourceFlow[] = []
  const outputsRaw: ResourceFlow[] = []
  let hasProducer = false
  for (const component of def.components) {
    if (component.kind !== 'producer') continue
    hasProducer = true
    if (component.inputs) inputsRaw.push(...component.inputs)
    outputsRaw.push(...component.outputs)
  }
  // Non-producers never yield output — skip the modifier work entirely rather than
  // compute adjacency/aura/staffing sources whose result is thrown away.
  if (!hasProducer) return null

  const modifiers = producerModifiers(entity, city, registry, spatial)
  return {
    modifiers,
    inputs: mapFlows(inputsRaw, modifiers),
    outputs: mapFlows(outputsRaw, modifiers),
  }
}

/**
 * The per-second *output* breakdown for one placed entity: for each producer output, its
 * base rate, the modifiers acting on it, and the effective rate through the stack. The
 * single source for both what production applies and the "why is this number" panel — they
 * can never drift. This is *capacity* (full throughput); starvation is applied in
 * `resolveProduction`, not here.
 */
export function entityProduction(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): OutputBreakdown[] {
  const flows = entityFlows(entity, city, registry, spatial)
  return flows ? [...flows.outputs] : []
}

/**
 * The per-second *input* breakdown for one placed entity (M7): what a refined producer
 * draws at full throughput, scaled by the same modifiers as its outputs. Empty for raw
 * extractors and non-producers. Capacity, like `entityProduction` — the actual (possibly
 * throttled) draw is applied in `resolveProduction`.
 */
export function entityConsumption(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): InputBreakdown[] {
  const flows = entityFlows(entity, city, registry, spatial)
  return flows ? [...flows.inputs] : []
}

/**
 * How much of a recipe can run this tick given the inputs actually in `resources` — a
 * fraction in [0, 1]. 1 when every input is fully stocked (or there are none); < 1 when
 * an input is scarce (partial production — the recipe is limited by its bottleneck input);
 * 0 when an input is empty (fully starved → the building idles). Scaling every input *and*
 * output by this one fraction keeps the recipe ratio intact under starvation. `dt` sizes
 * the demand so the check matches the amount the tick will actually consume.
 */
export function throughputFraction(
  inputs: readonly FlowBreakdown[],
  resources: ResourceLedger,
  dt: number,
): number {
  let fraction = 1
  for (const input of inputs) {
    const need = input.effective * dt
    if (need <= 0) continue
    const have = resources[input.resourceId]?.amount ?? 0
    if (have <= 0) return 0
    if (have < need) fraction = Math.min(fraction, have / need)
  }
  return clamp(fraction, 0, 1)
}

/**
 * Advance production by `dt` seconds: for every producer entity, compute its recipe's
 * effective rates through the modifier stack, throttle by input availability (starvation),
 * then consume the inputs and apply the outputs to the ledger (respecting caps). Inputs are
 * drawn from — and starvation is measured against — the *running* ledger, so a Lumber Camp
 * earlier in the tick can feed a Sawmill later in the same tick (deterministic in entity
 * order). Overflow above a cap is wasted (GDD brake), matching how outputs already behave.
 */
export function resolveProduction(
  city: CityState,
  dt: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): ProductionResult {
  let next = city
  const events: (ResourceProducedEvent | ResourceConsumedEvent)[] = []

  for (const entity of city.entities) {
    const flows = entityFlows(entity, city, registry, spatial)
    if (!flows) continue

    const fraction = throughputFraction(flows.inputs, next.resources, dt)
    if (fraction <= 0) continue // fully starved: neither consume nor produce

    for (const input of flows.inputs) {
      const amount = input.effective * dt * fraction
      if (amount <= 0) continue
      next = addResource(next, input.resourceId, -amount)
      events.push({ type: 'resourceConsumed', resourceId: input.resourceId, amount })
    }
    for (const output of flows.outputs) {
      const amount = output.effective * dt * fraction
      if (amount === 0) continue
      next = addResource(next, output.resourceId, amount)
      events.push({ type: 'resourceProduced', resourceId: output.resourceId, amount })
    }
  }

  return { city: next, events }
}

// ── Live production status, for legibility (M7) ──────────────────────────────
// A per-building answer to "why is this idle / running slow?" — reads the *live* ledger,
// so it is deliberately NOT memoised and is only called for the inspected building, never
// the hot path.

export type ProductionState = 'producing' | 'starved' | 'unstaffed' | 'inactive'

export interface ProductionStatus {
  readonly state: ProductionState
  /** For 'starved', the scarcest input holding the recipe back (what the player must supply). */
  readonly limitingResourceId?: string
}

/**
 * Why a producer is (not) running right now: `inactive` for a non-producer, `unstaffed`
 * when a staffable producer has zero workers (→ zero throughput), `starved` when an input
 * can't sustain full throughput this second (naming the scarcest one), else `producing`.
 * Derived from the same recipe + modifier stack the sim uses.
 */
export function productionStatus(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): ProductionStatus {
  const flows = entityFlows(entity, city, registry, spatial)
  if (!flows) return { state: 'inactive' }

  const capacity = workforceCapacity(registry.findBuilding(entity.defId))
  if (capacity > 0 && entity.workers === 0) return { state: 'unstaffed' }

  let limiting: string | undefined
  let minRatio = 1
  for (const input of flows.inputs) {
    const need = input.effective // per-second demand at full throughput
    if (need <= 0) continue
    const have = city.resources[input.resourceId]?.amount ?? 0
    const ratio = have / need
    if (ratio < minRatio) {
      minRatio = ratio
      limiting = input.resourceId
    }
  }
  if (limiting !== undefined && minRatio < 1 - 1e-9) {
    return { state: 'starved', limitingResourceId: limiting }
  }
  return { state: 'producing' }
}

// Read-side memos for `productionRates`/`inputRates` (the D10 identity-memo pattern,
// mirroring the spatial index cache). Gross capacity rates are a pure function of
// `(map, entities, research, era)` — production reads terrain adjacency, aura coverage, each
// entity's `workers`, (M9) the unlocked-tech set, and (M10) the era that gates zoning rules, but
// never `resources` or `population` — so they change only on a placement/staffing/expansion op,
// a research unlock, *or an era advance*, never on an ordinary production tick. Yet the HUD rate
// arrows, the advisor's food-net, and the resource breakdown all read these on *every* store
// update (every tick); without the memo each call re-ran the recipe over every entity × every
// modifier source. Keyed on the entities array with nested map-, research- *and era-* identity
// checks — each updates immutably, so a new reference is exactly when its modifiers changed and
// the cache must refresh (a stale hit would otherwise ignore a just-unlocked node or a
// just-advanced era's zoning rules). A cache hit equals a recompute (no hidden state that can
// desync the sim), and concurrent boards (offline replay, tests) stay isolated via the WeakMap.
interface RatesCacheEntry {
  readonly map: MapState
  readonly research: ResearchState
  readonly era: EraState
  readonly rates: Readonly<Record<string, number>>
}
const outputRatesCache = new WeakMap<ReadonlyArray<EntityState>, RatesCacheEntry>()
const inputRatesCache = new WeakMap<ReadonlyArray<EntityState>, RatesCacheEntry>()

/**
 * Derived, not stored (§5.4): the current gross *output* rate per second for each resource,
 * through the same modifier stack production uses (so the HUD's rate arrows can never drift
 * from what production applies). Capacity, not actual — it assumes inputs are available, the
 * same way the placement forecast assumes full staffing. Memoised on `(map, entities)`
 * identity → O(1) on a normal tick. The returned record is shared — treat it as read-only.
 */
export function productionRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const cached = outputRatesCache.get(city.entities)
  if (
    cached &&
    cached.map === city.map &&
    cached.research === city.research &&
    cached.era === city.era
  )
    return cached.rates

  const rates: Record<string, number> = {}
  for (const entity of city.entities) {
    for (const { resourceId, effective } of entityProduction(entity, city, registry, spatial)) {
      rates[resourceId] = (rates[resourceId] ?? 0) + effective
    }
  }
  outputRatesCache.set(city.entities, {
    map: city.map,
    research: city.research,
    era: city.era,
    rates,
  })
  return rates
}

/**
 * Derived, not stored (§5.4): the current gross *input* draw per second for each resource —
 * the recipe consumption of every refined producer (M7). Same capacity semantics and same
 * `(map, entities)` identity memo as `productionRates`, so `consumptionRates` (rates.ts) can
 * fold recipe draws in beside the citizen food drain and every net-rate reader picks them up
 * for free. Shared record — read-only.
 */
export function inputRates(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): Readonly<Record<string, number>> {
  const cached = inputRatesCache.get(city.entities)
  if (
    cached &&
    cached.map === city.map &&
    cached.research === city.research &&
    cached.era === city.era
  )
    return cached.rates

  const rates: Record<string, number> = {}
  for (const entity of city.entities) {
    for (const { resourceId, effective } of entityConsumption(entity, city, registry, spatial)) {
      rates[resourceId] = (rates[resourceId] ?? 0) + effective
    }
  }
  inputRatesCache.set(city.entities, {
    map: city.map,
    research: city.research,
    era: city.era,
    rates,
  })
  return rates
}
