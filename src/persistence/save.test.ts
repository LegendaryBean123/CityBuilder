import { describe, it, expect } from 'vitest'
import { clearSave, loadGame, saveGame } from './save'
import { serialize, deserialize, hydrateState } from './schema/save'
import { createMemoryAdapter } from './storage/memoryAdapter'
import { createInitialState, createTickSteps } from '../systems/sim/pipeline'
import { simulate } from '../engine/simulate'
import { createSpatialService } from '../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, SAWMILL, WOOD, PLANKS, TOOLS } from '../content'
import { plainGrassTile, staffFully } from '../test/board'
import { hashValue } from '../utils/hash'
import type { GameState } from '../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

/** A non-trivial state: some wood, one placed camp, a few ticks in. */
function playedState(): GameState {
  let s = createInitialState(registry, 77)
  s = simulate(
    s,
    Array.from({ length: 25 }, () => ({ type: 'tap' as const })),
    0,
    steps,
  ).state
  s = simulate(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }], 0, steps).state
  const { x, y } = plainGrassTile(s.world.city.map)
  s = simulate(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x, y }], 0, steps).state
  s = simulate(s, staffFully(s.world.city.entities[0].id), 0, steps).state
  for (let i = 0; i < 5; i++) s = simulate(s, [], 1, steps).state
  return s
}

describe('save round-trip (lossless)', () => {
  it('serialize → deserialize preserves the state exactly', () => {
    const state = playedState()
    const restored = deserialize(serialize(state, 1000), registry, 0).state
    expect(hashValue(restored)).toBe(hashValue(state))
  })

  it('saveGame → loadGame preserves progress with no data loss', async () => {
    const adapter = createMemoryAdapter()
    const state = playedState()
    await saveGame(adapter, state, 1000)

    const loaded = await loadGame(adapter, registry, 0)
    expect(loaded).not.toBeNull()
    expect(hashValue(loaded!.state)).toBe(hashValue(state))
    expect(loaded!.state.world.city.resources[WOOD].amount).toBe(5)
    expect(loaded!.state.world.city.entities).toHaveLength(1)
  })

  it('returns null when there is no save', async () => {
    expect(await loadGame(createMemoryAdapter(), registry, 0)).toBeNull()
  })
})

describe('save safety', () => {
  it('recovers from the backup when the main slot is corrupt', async () => {
    const adapter = createMemoryAdapter()
    const good = playedState() // 1 camp, 5 wood
    await saveGame(adapter, good, 1000) // main = good
    await saveGame(adapter, createInitialState(registry, 77), 2000) // main = fresh; good rotated to backup
    await adapter.write('save', '{ this is not valid json') // corrupt the main slot

    const loaded = await loadGame(adapter, registry, 0)
    expect(loaded).not.toBeNull()
    // Corrupt main is skipped; the backup (the previous good save) is recovered.
    expect(hashValue(loaded!.state)).toBe(hashValue(good))
    expect(loaded!.state.world.city.entities).toHaveLength(1)
  })

  it('recovers from backup when the main slot is valid JSON but not a save', async () => {
    const adapter = createMemoryAdapter()
    const good = playedState()
    await saveGame(adapter, good, 1000)
    await saveGame(adapter, createInitialState(registry, 77), 2000) // good rotated to backup
    // Valid JSON, but not a save object — must be treated as corrupt, not loaded as
    // a fresh city (which would silently discard the recoverable backup).
    await adapter.write('save', '42')

    const loaded = await loadGame(adapter, registry, 0)
    expect(loaded).not.toBeNull()
    expect(hashValue(loaded!.state)).toBe(hashValue(good))
    expect(loaded!.state.world.city.entities).toHaveLength(1)
  })

  it('a corrupt main is not rotated over a good backup on the next save', async () => {
    const adapter = createMemoryAdapter()
    const good = playedState()
    await saveGame(adapter, good, 1000) // main = good
    await saveGame(adapter, createInitialState(registry, 77), 2000) // main = fresh; backup = good
    await adapter.write('save', 'not-json-at-all') // corrupt the main slot

    // Saving again must NOT rotate the corrupt main into the good backup.
    await saveGame(adapter, createInitialState(registry, 77), 3000)

    const backup = await adapter.read('save.backup')
    expect(backup).not.toBeNull()
    // The backup is still the good save — recoverable, not junk.
    const recovered = deserialize(backup!, registry, 0).state
    expect(hashValue(recovered)).toBe(hashValue(good))
  })
})

describe('clearSave (restart)', () => {
  it('wipes both slots so the next load starts fresh', async () => {
    const adapter = createMemoryAdapter()
    // Two saves so both the main and backup slots are populated.
    await saveGame(adapter, playedState(), 1000)
    await saveGame(adapter, playedState(), 2000)
    expect(await loadGame(adapter, registry, 0)).not.toBeNull()

    await clearSave(adapter)

    expect(await loadGame(adapter, registry, 0)).toBeNull()
    expect(await adapter.read('save')).toBeNull()
    expect(await adapter.read('save.backup')).toBeNull()
  })

  it('is a no-op when there is nothing to clear', async () => {
    await expect(clearSave(createMemoryAdapter())).resolves.toBeUndefined()
  })
})

describe('land expansion persistence (M4)', () => {
  it('round-trips an expanded (larger-than-8×8) board losslessly, no migration', () => {
    let s = playedState()
    // Fund and expand the board twice, then keep playing a few ticks.
    const c = s.world.city
    s = {
      ...s,
      world: {
        ...s.world,
        city: {
          ...c,
          resources: {
            ...c.resources,
            wood: { amount: 100000, cap: 1_000_000 },
            stone: { amount: 100000, cap: 1_000_000 },
          },
        },
      },
    }
    s = simulate(s, [{ type: 'expandLand' }], 0, steps).state
    s = simulate(s, [{ type: 'expandLand' }], 0, steps).state
    for (let i = 0; i < 3; i++) s = simulate(s, [], 1, steps).state

    expect(s.world.city.map.width).toBeGreaterThan(8)
    const restored = deserialize(serialize(s, 1000), registry, 0).state
    expect(hashValue(restored)).toBe(hashValue(s))
    expect(restored.world.city.map.width).toBe(s.world.city.map.width)
    // The pre-expansion camp still sits on a valid tile after the round-trip.
    expect(restored.world.city.entities).toHaveLength(1)
  })
})

describe('tolerant loading (§8.3)', () => {
  it('defaults missing fields instead of failing', () => {
    // A partial/older save missing tick and resources entirely.
    const partial = {
      world: { city: { entities: [], nextEntityId: 1, rng: { seed: 5, cursor: 0 } } },
    }
    const hydrated = hydrateState(partial, registry, 0)
    expect(hydrated.tick).toBe(0)
    expect(hydrated.world.city.resources[WOOD]).toEqual({ amount: 0, cap: 1000 }) // defaulted from catalog
  })
})

describe('production-chain save compatibility (M7)', () => {
  /** A played state carrying a placed Sawmill and refined-resource stockpiles. */
  function chainState(): GameState {
    const s = playedState()
    const c = s.world.city
    return {
      ...s,
      world: {
        ...s.world,
        city: {
          ...c,
          // Enough citizens to keep every worker valid (Σworkers ≤ population), so hydrate's
          // reconcileWorkers is a no-op and the round-trip is genuinely lossless.
          population: 10,
          // A refined producer on the board, plus refined-good balances.
          entities: [
            ...c.entities,
            { id: 'saw1', defId: SAWMILL, position: { x: 5, y: 5 }, workers: 2 },
          ],
          resources: {
            ...c.resources,
            [PLANKS]: { amount: 42, cap: 500 },
            [TOOLS]: { amount: 7, cap: 300 },
          },
        },
      },
    }
  }

  it('round-trips a chain city (Sawmill + Planks + Tools) losslessly, no migration', () => {
    const state = chainState()
    const restored = deserialize(serialize(state, 1000), registry, 0).state
    expect(hashValue(restored)).toBe(hashValue(state))
    expect(restored.world.city.resources[PLANKS].amount).toBe(42)
    expect(restored.world.city.resources[TOOLS].amount).toBe(7)
    expect(restored.world.city.entities.some((e) => e.defId === SAWMILL)).toBe(true)
  })

  it('hydrates a pre-M7 save (no Planks/Tools rows) with the new resources defaulted to 0', () => {
    // An older city that only knew Wood — the M7 resources are added as fresh ledger rows.
    const preM7 = {
      world: {
        city: {
          entities: [],
          nextEntityId: 1,
          rng: { seed: 5, cursor: 0 },
          resources: { [WOOD]: { amount: 100, cap: 1000 } },
        },
      },
    }
    const hydrated = hydrateState(preM7, registry, 0)
    expect(hydrated.world.city.resources[WOOD].amount).toBe(100) // existing kept
    expect(hydrated.world.city.resources[PLANKS]).toEqual({ amount: 0, cap: 500 }) // new, defaulted
    expect(hydrated.world.city.resources[TOOLS]).toEqual({ amount: 0, cap: 300 })
  })
})
