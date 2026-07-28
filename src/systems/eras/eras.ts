// Era system (M10, §3.10, D26): the macro progression layer — the rules that change which era a
// run is in. Pure functions over CityState (given state + inputs → next state); no React, no
// wall-clock, no randomness, so the live loop, offline replay, and tests share one code path.
//
// The system is deliberately *thin*, and that is the whole architectural point. It owns:
//   • which era the run is in (a single id in CityState),
//   • the advancement transaction (validate the gate → pay the basket → move up the ladder).
// It owns *no* era-specific behaviour. What an era reveals — buildings, technologies, zoning
// rules — is expressed by that content pointing back at the era through `{kind:'eraAtLeast'}`
// requirements (D16's vocabulary, reused a third time after M9's `techUnlocked`). Adding a
// fourth era is therefore a content row plus gates on the content it should open: no branch in
// this file ever names an era, and no system anywhere asks "which era is it?" in order to decide
// how to behave — they ask "are my requirements met?", exactly as they already did.
//
// The gate itself is the milestone's other commitment: its conditions are queries over the M8
// statistics aggregate (see `conditions.ts`), never bespoke inspections of simulation state.

import type { CityState, EraState } from '../../types/state'
import type { EraDef } from '../../types/content'
import type { ContentRegistry } from '../../engine/registry/registry'
import { meetsAll } from '../unlocks/unlocks'
import { canAfford, spend } from '../economy/economy'
import { metConditionCount } from './conditions'

/**
 * The era a fresh run starts in: the lowest rung of the ladder (the registry validates that it
 * is the one era with no advancement gate). A catalog with no eras yields a sentinel empty id,
 * which every `eraAtLeast` gate reads as unmet — the pre-M10 game, still perfectly playable.
 */
export function startingEra(registry: ContentRegistry): EraState {
  return { currentId: registry.allEras()[0]?.id ?? '' }
}

/** The current era's definition, or undefined if the run's era id doesn't resolve. */
export function currentEra(city: CityState, registry: ContentRegistry): EraDef | undefined {
  return registry.findEra(city.era.currentId)
}

/**
 * The next rung up, or undefined when the run is in the final era. Derived from `order` rather
 * than a `nextId` link on the def, so inserting an era mid-ladder is a pure data edit — no
 * existing definition has to be re-pointed.
 */
export function nextEra(city: CityState, registry: ContentRegistry): EraDef | undefined {
  const current = currentEra(city, registry)
  if (!current) return registry.allEras()[0]
  return registry.allEras().find((e) => e.order > current.order)
}

/**
 * Whether the city has reached (or passed) an era — the predicate behind the `eraAtLeast`
 * requirement, exposed here for callers that hold an era id directly.
 */
export function isEraAtLeast(city: CityState, eraId: string, registry: ContentRegistry): boolean {
  const current = currentEra(city, registry)
  const required = registry.findEra(eraId)
  if (!current || !required) return false
  return current.order >= required.order
}

/**
 * The state of the Advancement Project right now:
 *   `maxed`        — the final era; there is nothing above it.
 *   `locked`       — the core `requires` or the any-N-of-M condition menu is not satisfied.
 *   `unaffordable` — the gate is open but the resource basket isn't paid for yet.
 *   `available`    — commissioning the project would succeed.
 * The single source of truth the intent and the UI both read, so what the button offers and
 * what the sim allows can never disagree (the same contract M9's `techAvailability` uses).
 */
export type EraAvailability = 'maxed' | 'locked' | 'unaffordable' | 'available'

export function eraAvailability(city: CityState, registry: ContentRegistry): EraAvailability {
  const next = nextEra(city, registry)
  if (!next?.advancement) return 'maxed'
  const { cost, requires, conditions, requireAnyOf } = next.advancement
  if (!meetsAll(requires, city, registry)) return 'locked'
  // The statistics half of the gate (GDD §55): a *choice* of conditions, so a specialist can
  // advance through their own strengths instead of every run converging on the same checklist.
  if (metConditionCount(conditions, city.stats) < requireAnyOf) return 'locked'
  if (!canAfford(city, cost)) return 'unaffordable'
  return 'available'
}

export interface AdvanceEraResult {
  readonly city: CityState
  /** True iff the advance succeeded; false leaves the city untouched. */
  readonly ok: boolean
  /** The era left behind and the era entered — the payload of the `eraAdvanced` event. */
  readonly fromEraId?: string
  readonly toEraId?: string
}

/**
 * Commission the Advancement Project: valid only when `available`. Debits the basket through the
 * economy and moves the run up one rung, returning the city untouched when the transaction is
 * invalid (a bad intent is a deterministic no-op, never a throw — the M9 `researchTech` contract).
 *
 * Advancing never invalidates the city (GDD §55): nothing is removed, reset, or refunded. Every
 * building keeps working; what changes is that new content is revealed and — with M10's zoning
 * rules — previously inert data starts contributing, which is what makes the layout the player
 * already owns suddenly worth re-solving.
 */
export function advanceEra(city: CityState, registry: ContentRegistry): AdvanceEraResult {
  if (eraAvailability(city, registry) !== 'available') return { city, ok: false }
  const from = currentEra(city, registry)
  const next = nextEra(city, registry)
  // Unreachable while availability is 'available' (it already proved both resolve); the guard
  // keeps the function total rather than relying on that invariant.
  if (!next?.advancement) return { city, ok: false }

  const paid = spend(city, next.advancement.cost)
  return {
    city: { ...paid, era: { currentId: next.id } },
    ok: true,
    fromEraId: from?.id ?? city.era.currentId,
    toEraId: next.id,
  }
}

/**
 * Tolerantly rebuild era state from possibly-partial saved data (§8.3): a pre-M10 save has none →
 * the starting era, and an id that no longer resolves (a removed/renamed era) falls back to the
 * start rather than stranding the run on a ghost rung. Additive — no migration.
 *
 * Falling back *down* the ladder is the deliberate choice: it re-locks content until the player
 * re-advances, which is recoverable, whereas guessing upward would hand out content never earned.
 */
export function hydrateEra(raw: unknown, registry: ContentRegistry): EraState {
  const currentId =
    raw && typeof raw === 'object' ? (raw as Partial<EraState>).currentId : undefined
  if (typeof currentId === 'string' && registry.findEra(currentId)) return { currentId }
  return startingEra(registry)
}
