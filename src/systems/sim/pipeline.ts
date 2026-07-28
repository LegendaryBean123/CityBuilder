// The tick pipeline: the game-specific composition that turns the generic
// engine `simulate()` runner into *this game's* tick. It defines the fixed,
// deterministic phase order (§7.1) — apply intents, then resolve production —
// and provides the initial-state factory. Lives in `systems/` (not `engine/`)
// so the dependency arrow stays downward: this imports engine + sibling systems'
// public surfaces; engine never imports back up.
//
// Structural sharing (D2) is preserved throughout: `withCity` returns the same
// GameState when the city didn't change. (M8: the read-only stats step now touches
// MetaState.stats on any tick that records an event, so MetaState identity is no
// longer stable across ticks — the lifetime aggregate advances with play. No selector
// depends on that stability; the stats slices are write-only w.r.t. the sim.)

import { simulate, type TickResult, type TickStep } from '../../engine/simulate'
import { createRngState } from '../../engine/rng/rng'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { CityState, GameState, ResourceLedger } from '../../types/state'
import type { Intent } from '../../types/intents'
import type { SimEvent } from '../../types/events'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { WOOD } from '../../content'
import { addResource } from '../economy/economy'
import { buyBuilding } from '../construction/construction'
import { placeBuilding, moveBuilding, removeBuilding, undoSpatial } from '../placement/placement'
import { expandLand } from '../placement/land'
import { resolveProduction } from '../production/production'
import { generateMap, BOARD_WIDTH, BOARD_HEIGHT } from '../placement/mapGen'
import { STARTING_POPULATION, assignWorker, unassignWorker } from '../citizens/citizens'
import { resolvePopulation } from '../citizens/population'
import { emptyStats, accrueStats } from '../stats'
import { emptyResearch, researchTech } from '../tech'
import { advanceEra, startingEra } from '../eras'

// [tuning] Manual tap yield (MVP: +1 Wood, no cooldown → ~25 taps to first build).
export const GATHER_AMOUNT = 1

/** Build a fresh resource ledger from the catalog: every resource at 0 / its cap. */
function initialLedger(registry: ContentRegistry): ResourceLedger {
  const ledger: Record<string, { amount: number; cap: number }> = {}
  for (const def of registry.allResources()) {
    ledger[def.id] = { amount: 0, cap: def.baseCap }
  }
  return ledger
}

/** A brand-new city: a freshly-generated board, nothing built, nothing gathered. */
export function createInitialCity(registry: ContentRegistry, seed: number): CityState {
  // Generate the board from the seed; the advanced RNG state is stored so play
  // continues the same deterministic sequence after generation.
  const { map, rng } = generateMap(BOARD_WIDTH, BOARD_HEIGHT, createRngState(seed))
  return {
    map,
    resources: initialLedger(registry),
    entities: [],
    inventory: {},
    // Founding citizens (M3): enough to staff the first producer before any House.
    population: STARTING_POPULATION,
    growth: 0,
    nextEntityId: 1,
    undo: [],
    rng,
    // Nothing researched yet (M9); the research intent fills this as the player spends RP.
    research: emptyResearch(),
    // The run opens on the first rung of the era ladder (M10); the advance-era intent climbs it.
    era: startingEra(registry),
    // Per-run statistics start empty (M8); the stats tick step fills them as play proceeds.
    stats: emptyStats(),
  }
}

/** A brand-new game state (tick 0, default meta, one fresh city). */
export function createInitialState(registry: ContentRegistry, seed: number): GameState {
  return {
    tick: 0,
    // Lifetime statistics also start empty on a clean install (M8).
    meta: { settings: {}, stats: emptyStats() },
    world: { city: createInitialCity(registry, seed) },
  }
}

/** Replace the city, preserving GameState identity when unchanged (D2). */
function withCity(state: GameState, city: CityState): GameState {
  if (city === state.world.city) return state
  return { ...state, world: { ...state.world, city } }
}

/**
 * Build the ordered tick steps for this game. The registry is captured so the
 * steps are pure `(ctx) => void` closures the engine can run.
 */
export function createTickSteps(
  registry: ContentRegistry,
  spatial: SpatialService,
): TickStep<GameState>[] {
  const applyIntents: TickStep<GameState> = (ctx) => {
    let city = ctx.state.world.city
    for (const intent of ctx.intents) {
      city = applyIntent(city, intent, registry, spatial, ctx.emit)
    }
    ctx.state = withCity(ctx.state, city)
  }

  const production: TickStep<GameState> = (ctx) => {
    // dt=0 dispatches (intent-only, from the live dispatcher) neither produce nor
    // advance the clock — they exist only to apply intents responsively.
    if (ctx.dt <= 0) return
    const { city, events } = resolveProduction(ctx.state.world.city, ctx.dt, registry, spatial)
    for (const event of events) ctx.emit(event)
    ctx.state = withCity(ctx.state, city)
    ctx.state = { ...ctx.state, tick: ctx.state.tick + 1 }
  }

  // Runs after production (produce → consume → grow) so this tick's food can feed
  // this tick's citizens. Food consumption + population growth/decline (M3).
  const population: TickStep<GameState> = (ctx) => {
    if (ctx.dt <= 0) return
    const { city, events } = resolvePopulation(ctx.state.world.city, ctx.dt, registry)
    for (const event of events) ctx.emit(event)
    ctx.state = withCity(ctx.state, city)
    // Once-per-tick heartbeat (M8): emitted here, after population settles, so it carries the
    // final tick number *and* population — a clock edge on the bus for the stats ring buffer
    // and the aggregator's peak-population source. Only on a real (dt > 0) tick; intent-only
    // dt = 0 dispatches don't advance the clock.
    ctx.emit({ type: 'tick', tick: ctx.state.tick, population: city.population })
  }

  // Read-only measurement (M8, D7): runs *last* so it observes every event the earlier steps
  // emitted this tick (via ctx.events), folding them into the per-run and lifetime aggregates.
  // Writes only the stats slices — no other step reads them — so it can never influence the
  // sim. In the pipeline (not a bus subscriber) so offline replay and the determinism test
  // accrue stats identically to live play.
  const stats: TickStep<GameState> = (ctx) => {
    ctx.state = accrueStats(ctx.state, ctx.events, ctx.dt)
  }

  return [applyIntents, production, population, stats]
}

/** Apply a single intent to the city, emitting the corresponding event. */
function applyIntent(
  city: CityState,
  intent: Intent,
  registry: ContentRegistry,
  spatial: SpatialService,
  emit: (event: SimEvent) => void,
): CityState {
  switch (intent.type) {
    case 'tap': {
      const next = addResource(city, WOOD, GATHER_AMOUNT)
      if (next !== city) emit({ type: 'resourceGathered', resourceId: WOOD, amount: GATHER_AMOUNT })
      return next
    }
    case 'buyBuilding': {
      const { city: next, defId } = buyBuilding(city, intent.defId, registry)
      if (defId) emit({ type: 'buildingBought', defId })
      return next
    }
    case 'placeBuilding': {
      const {
        city: next,
        entity,
        ok,
      } = placeBuilding(city, intent.defId, intent.x, intent.y, registry, spatial)
      if (ok && entity)
        emit({
          type: 'buildingPlaced',
          defId: entity.defId,
          entityId: entity.id,
          x: intent.x,
          y: intent.y,
        })
      return next
    }
    case 'moveBuilding': {
      const { city: next, ok } = moveBuilding(
        city,
        intent.entityId,
        intent.x,
        intent.y,
        registry,
        spatial,
      )
      if (ok) emit({ type: 'buildingMoved', entityId: intent.entityId, x: intent.x, y: intent.y })
      return next
    }
    case 'removeBuilding': {
      const { city: next, ok, entity } = removeBuilding(city, intent.entityId)
      if (ok) {
        emit({ type: 'buildingRemoved', entityId: intent.entityId })
        // Removing a staffed building frees its workers — emit the labour delta so it
        // isn't a silent unstaffing (M3 debt; matters for M8 stats).
        if (entity && entity.workers > 0)
          emit({ type: 'workerAssignmentChanged', entityId: entity.id, delta: -entity.workers })
      }
      return next
    }
    case 'undoSpatial': {
      const { city: next } = undoSpatial(city)
      return next
    }
    case 'assignWorker': {
      const { city: next, ok } = assignWorker(city, intent.entityId, registry)
      if (ok) emit({ type: 'workerAssignmentChanged', entityId: intent.entityId, delta: 1 })
      return next
    }
    case 'unassignWorker': {
      const { city: next, ok } = unassignWorker(city, intent.entityId)
      if (ok) emit({ type: 'workerAssignmentChanged', entityId: intent.entityId, delta: -1 })
      return next
    }
    case 'expandLand': {
      const { city: next, ok } = expandLand(city)
      if (ok) emit({ type: 'landExpanded', width: next.map.width, height: next.map.height })
      return next
    }
    case 'researchTech': {
      // Research is a deterministic transaction over CityState (spend RP + unlock the node),
      // applied like any other intent — so live play, offline replay, and the replay-determinism
      // test drive the exact same code path. A failed transaction is a silent no-op.
      const { city: next, ok } = researchTech(city, intent.techId, registry)
      if (ok) emit({ type: 'techUnlocked', techId: intent.techId })
      return next
    }
    case 'advanceEra': {
      // The Advancement Project (M10): a deterministic transaction over CityState, applied like
      // every other intent — so live play, offline replay, and the determinism test drive one
      // code path. A gate that isn't satisfied is a silent no-op, never a throw.
      const { city: next, ok, fromEraId, toEraId } = advanceEra(city, registry)
      if (ok && fromEraId !== undefined && toEraId !== undefined) {
        emit({ type: 'eraAdvanced', fromEraId, toEraId })
      }
      return next
    }
    default: {
      // Exhaustiveness guard: a new intent type must be handled here.
      const _never: never = intent
      return _never
    }
  }
}

/**
 * Convenience wrapper: run one full tick. Used by the live loop, offline replay,
 * and tests, so all three drive the *exact same* step (§3.15 — offline is replay,
 * not a parallel implementation).
 */
export function runTick(
  state: GameState,
  intents: readonly Intent[],
  dt: number,
  steps: readonly TickStep<GameState>[],
): TickResult<GameState> {
  return simulate(state, intents, dt, steps)
}
