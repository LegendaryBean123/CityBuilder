// The era transaction and gate (M10): ladder navigation, the core + any-N-of-M advancement gate,
// the spend, `eraAtLeast` ordering, and tolerant hydration. Unit tests over the pure functions
// (no pipeline) — the end-to-end run through the real tick lives in `sim/m10Eras.test.ts`.

import { describe, it, expect } from 'vitest'
import { createRegistry } from '../../engine/registry/registry'
import { createInitialCity } from '../sim/pipeline'
import { buildRegistry, WOOD, STONE, SETTLEMENT, VILLAGE, TOWN } from '../../content'
import { emptyStats, accrueEvents } from '../stats'
import {
  advanceEra,
  currentEra,
  eraAvailability,
  hydrateEra,
  isEraAtLeast,
  nextEra,
  startingEra,
} from './eras'
import type { CityState } from '../../types/state'
import type { SimEvent } from '../../types/events'

const registry = buildRegistry()

/** A city with the given resources and a stats aggregate folded from real events. */
function city(overrides: Partial<CityState> = {}): CityState {
  return { ...createInitialCity(registry, 1), ...overrides }
}

/** Stock the ledger without going through production (scaffolding). */
function withResources(c: CityState, amounts: Record<string, number>): CityState {
  const resources = { ...c.resources }
  for (const [id, amount] of Object.entries(amounts)) {
    resources[id] = { ...(resources[id] ?? { amount: 0, cap: 1_000_000 }), amount }
  }
  return { ...c, resources }
}

/** Fold events into the run's aggregate, so gate tests read genuinely event-derived stats. */
function withStats(c: CityState, ...events: SimEvent[]): CityState {
  return { ...c, stats: accrueEvents(c.stats ?? emptyStats(), events, 1) }
}

const produced = (resourceId: string, amount: number): SimEvent => ({
  type: 'resourceProduced',
  resourceId,
  amount,
})

/** Village's basket, so tests never hard-code numbers the content is free to retune. */
const villageCost = registry.getEra(VILLAGE).advancement!.cost

describe('the ladder', () => {
  it('a fresh run starts on the first rung', () => {
    expect(startingEra(registry).currentId).toBe(SETTLEMENT)
    expect(currentEra(city(), registry)?.id).toBe(SETTLEMENT)
    expect(nextEra(city(), registry)?.id).toBe(VILLAGE)
  })

  it('nextEra walks by order, and is undefined in the final era', () => {
    expect(nextEra(city({ era: { currentId: VILLAGE } }), registry)?.id).toBe(TOWN)
    expect(nextEra(city({ era: { currentId: TOWN } }), registry)).toBeUndefined()
  })

  it('eraAtLeast compares by order, so a rule that opens early keeps holding later', () => {
    const town = city({ era: { currentId: TOWN } })
    expect(isEraAtLeast(town, VILLAGE, registry)).toBe(true) // still true two rungs on
    expect(isEraAtLeast(town, TOWN, registry)).toBe(true) // inclusive
    expect(isEraAtLeast(city(), VILLAGE, registry)).toBe(false)
  })
})

describe('the advancement gate (core + any N of M)', () => {
  it('is locked while too few of the condition menu are met', () => {
    const c = withResources(city(), villageCost)
    expect(eraAvailability(c, registry)).toBe('locked')
    // One condition met is still short of the required two.
    expect(eraAvailability(withStats(c, produced(WOOD, 100_000)), registry)).toBe('locked')
  })

  it('opens once *any* two conditions are met — the specialist can pick their own route', () => {
    const stocked = withResources(city(), villageCost)
    // Route A: an industrialist (Wood + Food output).
    const industrial = withStats(stocked, produced(WOOD, 100_000), produced('food', 100_000))
    expect(eraAvailability(industrial, registry)).toBe('available')

    // Route B: a builder/optimiser (placements + rearrangements) — a completely different two.
    let spatial = stocked
    for (let i = 0; i < 8; i++) {
      spatial = withStats(spatial, {
        type: 'buildingPlaced',
        defId: 'x',
        entityId: 'e',
        x: 0,
        y: 0,
      })
    }
    for (let i = 0; i < 5; i++) {
      spatial = withStats(spatial, { type: 'buildingMoved', entityId: 'e', x: 0, y: 0 })
    }
    expect(eraAvailability(spatial, registry)).toBe('available')
  })

  it('reports unaffordable when the conditions hold but the basket is unpaid', () => {
    const c = withStats(city(), produced(WOOD, 100_000), produced('food', 100_000))
    expect(eraAvailability(c, registry)).toBe('unaffordable')
  })

  it('is maxed in the final era', () => {
    expect(eraAvailability(city({ era: { currentId: TOWN } }), registry)).toBe('maxed')
  })
})

describe('the advancement transaction', () => {
  const ready = (): CityState =>
    withStats(
      withResources(city(), { [WOOD]: 1000, [STONE]: 500 }),
      produced(WOOD, 100_000),
      produced('food', 100_000),
    )

  it('debits the basket and moves up one rung, reporting both ends for the event', () => {
    const before = ready()
    const { city: after, ok, fromEraId, toEraId } = advanceEra(before, registry)
    expect(ok).toBe(true)
    expect(fromEraId).toBe(SETTLEMENT)
    expect(toEraId).toBe(VILLAGE)
    expect(after.era.currentId).toBe(VILLAGE)
    expect(after.resources[WOOD].amount).toBe(1000 - villageCost[WOOD])
    expect(after.resources[STONE].amount).toBe(500 - villageCost[STONE])
  })

  it('never invalidates the city — buildings, workers and inventory are untouched', () => {
    const before = { ...ready(), inventory: { house: 2 } }
    const { city: after } = advanceEra(before, registry)
    expect(after.entities).toBe(before.entities)
    expect(after.inventory).toBe(before.inventory)
    expect(after.population).toBe(before.population)
  })

  it('is a deterministic no-op when the gate is unmet (no spend, identity preserved)', () => {
    const poor = withResources(city(), villageCost) // conditions unmet
    const { city: after, ok } = advanceEra(poor, registry)
    expect(ok).toBe(false)
    expect(after).toBe(poor)
  })

  it('cannot advance past the final era', () => {
    const top = withResources(city({ era: { currentId: TOWN } }), { [WOOD]: 10_000 })
    expect(advanceEra(top, registry).ok).toBe(false)
  })
})

describe('tolerant hydration (§8.3)', () => {
  it('a pre-M10 save (no era field) loads on the starting rung', () => {
    expect(hydrateEra(undefined, registry)).toEqual({ currentId: SETTLEMENT })
    expect(hydrateEra({}, registry)).toEqual({ currentId: SETTLEMENT })
  })

  it('round-trips a real era id', () => {
    expect(hydrateEra({ currentId: TOWN }, registry)).toEqual({ currentId: TOWN })
  })

  it('falls back *down* the ladder for an unresolvable era, never guessing upward', () => {
    expect(hydrateEra({ currentId: 'atlantis' }, registry)).toEqual({ currentId: SETTLEMENT })
  })
})

describe('a catalog with no eras is valid substrate (the pre-M10 game)', () => {
  // A minimal era-less catalog — the shipped one can't be used here because its content
  // *references* eras, and the registry rightly rejects a dangling `eraAtLeast` gate.
  const eraless = createRegistry({
    resources: [{ id: WOOD, name: 'Wood', baseCap: 100 }],
    buildings: [{ id: 'hut', name: 'Hut', cost: { [WOOD]: 1 }, components: [] }],
    terrain: [{ id: 'grass', name: 'Grass', buildable: true }],
  })

  it('starts on an empty era and every eraAtLeast gate reads as unmet', () => {
    const c = { ...createInitialCity(eraless, 1), era: startingEra(eraless) }
    expect(c.era.currentId).toBe('')
    expect(isEraAtLeast(c, VILLAGE, eraless)).toBe(false)
    expect(eraAvailability(c, eraless)).toBe('maxed') // nothing to advance to
  })
})
