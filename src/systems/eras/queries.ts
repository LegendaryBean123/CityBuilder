// Era query API (M10, §3.10): the read layer the UI and later systems depend on, so nobody
// re-derives era status or reaches into raw era/stat state. Pure functions over CityState +
// the registry — the same shape as M9's `systems/tech/queries`, and for the same reason: the
// era panel, the advisor, M16's achievements, and a future prestige screen should all ask
// questions rather than learn the internals.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { describeRequirement, meetsRequirement } from '../unlocks/unlocks'
import { eraConditionProgress, type EraConditionProgress } from './conditions'
import { currentEra, eraAvailability, nextEra, type EraAvailability } from './eras'

/** Everything the era panel renders — a complete answer to "where am I and what's next?". */
export interface EraProgressView {
  /** The era in force: what the player is playing right now. */
  readonly currentId: string
  readonly currentName: string
  readonly currentDescription: string
  /** How far up the ladder this run has climbed (1-based), and how many rungs exist. */
  readonly step: number
  readonly totalEras: number
  readonly availability: EraAvailability
  /** The rung above, or null in the final era. */
  readonly next: {
    readonly id: string
    readonly name: string
    /** What the next era changes — shown *before* advancing, so the choice is informed. */
    readonly description: string
    /** The Advancement Project's one-time basket, as `[resourceName, amount]` rows. */
    readonly cost: Readonly<Record<string, number>>
    /** Unmet hard prerequisites, ready to show (empty when the core is satisfied). */
    readonly unmetRequirements: readonly string[]
    /** The any-N-of-M menu with each row's progress — the checklist. */
    readonly conditions: readonly EraConditionProgress[]
    /** How many menu rows must be met, and how many currently are. */
    readonly requireAnyOf: number
    readonly metCount: number
  } | null
}

/**
 * The full era progress view. Derived entirely from `(city, registry)` — the era id, the
 * per-run statistics aggregate, and the ladder — so it is reproducible and identical under
 * replay, and it can never disagree with what `advanceEra` will actually allow (both read
 * `eraAvailability`).
 */
export function eraProgressView(city: CityState, registry: ContentRegistry): EraProgressView {
  const ladder = registry.allEras()
  const current = currentEra(city, registry)
  const next = nextEra(city, registry)

  return {
    currentId: current?.id ?? city.era.currentId,
    currentName: current?.name ?? 'Unknown Era',
    currentDescription: current?.description ?? '',
    step: current ? ladder.findIndex((e) => e.id === current.id) + 1 : 0,
    totalEras: ladder.length,
    availability: eraAvailability(city, registry),
    next:
      next?.advancement === undefined
        ? null
        : {
            id: next.id,
            name: next.name,
            description: next.description,
            cost: next.advancement.cost,
            unmetRequirements: (next.advancement.requires ?? [])
              .filter((r) => !meetsRequirement(r, city, registry))
              .map((r) => describeRequirement(r, registry)),
            // Progress is read against the *per-run* aggregate (`city.stats`), never the
            // lifetime copy — so progression resets with the city on prestige, exactly as
            // the CityState/MetaState split was designed for (§6.8).
            conditions: next.advancement.conditions.map((c) =>
              eraConditionProgress(c, city.stats, registry),
            ),
            requireAnyOf: next.advancement.requireAnyOf,
            metCount: next.advancement.conditions.reduce(
              (n, c) => (eraConditionProgress(c, city.stats, registry).met ? n + 1 : n),
              0,
            ),
          },
  }
}

/** The run's position on the ladder (0-based order), for achievement/rating queries (M16). */
export function eraOrder(city: CityState, registry: ContentRegistry): number {
  return currentEra(city, registry)?.order ?? 0
}
