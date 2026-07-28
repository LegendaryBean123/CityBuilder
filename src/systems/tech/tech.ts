// Technology system (M9, §3.9): the rules that change research state — validate a node's
// prerequisites (the DAG) + its fork exclusivity, debit its RP cost, and add it to the stored
// unlocked set. Pure functions over CityState (given state + inputs → next state); no React, no
// wall-clock, no randomness, so the live loop, offline replay, and tests share one code path and
// research is deterministic and replayable.
//
// It owns no new infrastructure: prerequisites are evaluated by the M4 requirement predicate
// (D16, reused verbatim — a `techUnlocked` edge is just another Requirement), and the cost is
// paid through the economy (`canAfford`/`spend`). Effects live elsewhere — modifier nodes in
// `techModifiers`, unlock nodes in each building's `requires` gate — so this file is only the
// *transaction*, never the effect.

import type { CityState, ResearchState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { meetsAll } from '../unlocks/unlocks'
import { canAfford, spend } from '../economy/economy'

/** A brand-new run has researched nothing. */
export function emptyResearch(): ResearchState {
  return { unlocked: [] }
}

/** Whether `techId` has been researched this run. */
export function isTechUnlocked(city: CityState, techId: string): boolean {
  return city.research.unlocked.includes(techId)
}

/**
 * Whether a *different* node in this node's mutually-exclusive fork is already researched — the
 * one check that makes a keystone fork a real "pick one" (GDD §65). Non-fork nodes (no
 * `exclusiveGroup`) are never excluded.
 */
export function exclusiveSiblingUnlocked(
  city: CityState,
  techId: string,
  registry: ContentRegistry,
): boolean {
  const group = registry.findTech(techId)?.exclusiveGroup
  if (group === undefined) return false
  return city.research.unlocked.some(
    (id) => id !== techId && registry.findTech(id)?.exclusiveGroup === group,
  )
}

/**
 * A node's status for this run: `unlocked` (owned), `excluded` (a fork sibling was taken →
 * permanently unavailable this run), `locked` (prereqs unmet), `unaffordable` (prereqs met but
 * not enough RP), or `available` (researchable right now). The single source of truth the intent
 * and the UI both read, so what the button offers and what the sim allows can never disagree.
 */
export type TechAvailability = 'unlocked' | 'excluded' | 'locked' | 'unaffordable' | 'available'

export function techAvailability(
  city: CityState,
  techId: string,
  registry: ContentRegistry,
): TechAvailability {
  const def = registry.findTech(techId)
  if (!def) return 'locked'
  if (isTechUnlocked(city, techId)) return 'unlocked'
  if (exclusiveSiblingUnlocked(city, techId, registry)) return 'excluded'
  if (!meetsAll(def.requires, city, registry)) return 'locked'
  if (!canAfford(city, def.cost)) return 'unaffordable'
  return 'available'
}

export interface ResearchResult {
  readonly city: CityState
  /** True iff the research succeeded (was `available`); false leaves the city untouched. */
  readonly ok: boolean
}

/**
 * Research `techId`: valid only when `available` (prereqs met, fork not already committed, RP
 * affordable). Debits the cost through the economy and appends the node to the unlocked set,
 * returning the same city untouched when the transaction is invalid (so a bad intent is a
 * deterministic no-op, never a throw). Idempotent by construction — an already-unlocked node is
 * not `available`, so re-researching it does nothing.
 */
export function researchTech(
  city: CityState,
  techId: string,
  registry: ContentRegistry,
): ResearchResult {
  if (techAvailability(city, techId, registry) !== 'available') return { city, ok: false }
  const def = registry.getTech(techId)
  const paid = spend(city, def.cost)
  return {
    city: { ...paid, research: { unlocked: [...paid.research.unlocked, techId] } },
    ok: true,
  }
}

/**
 * Tolerantly rebuild research state from possibly-partial saved data (§8.3): a pre-M9 save has
 * none → nothing researched; a newer save keeps only ids that still resolve to a real node
 * (a removed/renamed tech is dropped, not fatal) and de-dupes. Additive — no migration.
 */
export function hydrateResearch(raw: unknown, registry: ContentRegistry): ResearchState {
  const unlockedRaw =
    raw && typeof raw === 'object' ? (raw as Partial<ResearchState>).unlocked : undefined
  if (!Array.isArray(unlockedRaw)) return emptyResearch()
  const seen = new Set<string>()
  const unlocked: string[] = []
  for (const id of unlockedRaw) {
    if (typeof id === 'string' && !seen.has(id) && registry.findTech(id)) {
      seen.add(id)
      unlocked.push(id)
    }
  }
  return { unlocked }
}
