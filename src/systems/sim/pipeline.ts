// The tick pipeline: the game-specific composition that turns the generic
// engine `simulate()` runner into *this game's* tick. It defines the fixed,
// deterministic phase order (§7.1) — apply intents, then resolve production —
// and provides the initial-state factory. Lives in `systems/` (not `engine/`)
// so the dependency arrow stays downward: this imports engine + sibling systems'
// public surfaces; engine never imports back up.
//
// Structural sharing (D2) is preserved throughout: `withCity` returns the same
// GameState when the city didn't change, and MetaState is never touched during a
// normal tick, so its identity is stable across ticks.

import { simulate, type TickResult, type TickStep } from '../../engine/simulate'
import { createRngState } from '../../engine/rng/rng'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { CityState, GameState, ResourceLedger } from '../../types/state'
import type { Intent } from '../../types/intents'
import type { SimEvent } from '../../types/events'
import { WOOD } from '../../content'
import { addResource } from '../economy/economy'
import { buyBuilding } from '../construction/construction'
import { resolveProduction } from '../production/production'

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

/** A brand-new city: nothing built, nothing gathered, RNG seeded for later map gen. */
export function createInitialCity(registry: ContentRegistry, seed: number): CityState {
  return {
    resources: initialLedger(registry),
    entities: [],
    nextEntityId: 1,
    rng: createRngState(seed),
  }
}

/** A brand-new game state (tick 0, default meta, one fresh city). */
export function createInitialState(registry: ContentRegistry, seed: number): GameState {
  return {
    tick: 0,
    meta: { settings: {} },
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
export function createTickSteps(registry: ContentRegistry): TickStep<GameState>[] {
  const applyIntents: TickStep<GameState> = (ctx) => {
    let city = ctx.state.world.city
    for (const intent of ctx.intents) {
      city = applyIntent(city, intent, registry, ctx.emit)
    }
    ctx.state = withCity(ctx.state, city)
  }

  const production: TickStep<GameState> = (ctx) => {
    // dt=0 dispatches (intent-only, from the live dispatcher) neither produce nor
    // advance the clock — they exist only to apply intents responsively.
    if (ctx.dt <= 0) return
    const { city, events } = resolveProduction(ctx.state.world.city, ctx.dt, registry)
    for (const event of events) ctx.emit(event)
    ctx.state = withCity(ctx.state, city)
    ctx.state = { ...ctx.state, tick: ctx.state.tick + 1 }
  }

  return [applyIntents, production]
}

/** Apply a single intent to the city, emitting the corresponding event. */
function applyIntent(
  city: CityState,
  intent: Intent,
  registry: ContentRegistry,
  emit: (event: SimEvent) => void,
): CityState {
  switch (intent.type) {
    case 'tap': {
      const next = addResource(city, WOOD, GATHER_AMOUNT)
      if (next !== city) emit({ type: 'resourceGathered', resourceId: WOOD, amount: GATHER_AMOUNT })
      return next
    }
    case 'buyBuilding': {
      const { city: next, entity } = buyBuilding(city, intent.defId, registry)
      if (entity) emit({ type: 'buildingBought', defId: entity.defId, entityId: entity.id })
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
