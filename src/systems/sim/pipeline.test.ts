import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import { plainGrassTile, staffFully } from '../../test/board'
import { hashValue } from '../../utils/hash'
import type { GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

const woodOf = (s: GameState): number => s.world.city.resources[WOOD].amount
const campsOf = (s: GameState): number => s.world.city.entities.length
const invOf = (s: GameState): number => s.world.city.inventory[LUMBER_CAMP] ?? 0
const taps = (n: number): Intent[] => Array.from({ length: n }, () => ({ type: 'tap' }))
const buy: Intent = { type: 'buyBuilding', defId: LUMBER_CAMP }
const placeAtGrass = (s: GameState): Intent => {
  const { x, y } = plainGrassTile(s.world.city.map)
  return { type: 'placeBuilding', defId: LUMBER_CAMP, x, y }
}

// Intents apply at dt=0 (as the live dispatcher does); time advances at dt=1.
const applyIntents = (s: GameState, intents: Intent[]): GameState =>
  simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state

describe('headless simulation (given state + intents → next state)', () => {
  it('runs the whole idle loop with no UI: gather → buy → place → produce', () => {
    let s = createInitialState(registry, 123)
    expect(woodOf(s)).toBe(0)

    s = applyIntents(s, taps(25))
    expect(woodOf(s)).toBe(25)

    s = applyIntents(s, [buy])
    expect(woodOf(s)).toBe(0) // spent 25
    expect(invOf(s)).toBe(1) // in inventory, not yet placed
    expect(campsOf(s)).toBe(0)

    s = applyIntents(s, [placeAtGrass(s)])
    expect(invOf(s)).toBe(0) // consumed from inventory
    expect(campsOf(s)).toBe(1) // now on the board

    // Staff it fully (M3): 0 workers → 0 output; the loop now needs labour.
    s = applyIntents(s, staffFully(s.world.city.entities[0].id))

    // Passive income: each production tick adds 1 Wood (base rate on plain grass, full staff).
    s = tick(s)
    expect(woodOf(s)).toBe(1)
    s = tick(s)
    s = tick(s)
    expect(woodOf(s)).toBe(3)
  })

  it('only advances sim time on time ticks (dt>0)', () => {
    let s = createInitialState(registry, 1)
    s = applyIntents(s, taps(3))
    expect(s.tick).toBe(0) // intents don't advance the clock
    s = tick(s)
    expect(s.tick).toBe(1)
  })
})

describe('worker events on removal (M3 silent-unstaffing fix; matters for M8 stats)', () => {
  const placeStaffedCamp = (seed: number): { state: GameState; id: string; workers: number } => {
    let s = createInitialState(registry, seed)
    s = applyIntents(s, taps(25))
    s = applyIntents(s, [buy])
    s = applyIntents(s, [placeAtGrass(s)])
    const id = s.world.city.entities[0].id
    s = applyIntents(s, staffFully(id))
    return { state: s, id, workers: s.world.city.entities[0].workers }
  }

  it('emits a workerAssignmentChanged (delta = −workers) when a staffed building is removed', () => {
    const { state, id, workers } = placeStaffedCamp(5)
    expect(workers).toBeGreaterThan(0)

    const { events } = simulate(state, [{ type: 'removeBuilding', entityId: id }], 0, steps)
    expect(events.filter((e) => e.type === 'workerAssignmentChanged')).toEqual([
      { type: 'workerAssignmentChanged', entityId: id, delta: -workers },
    ])
    expect(events.some((e) => e.type === 'buildingRemoved')).toBe(true)
  })

  it('emits no worker event when removing an unstaffed building', () => {
    let s = createInitialState(registry, 5)
    s = applyIntents(s, taps(25))
    s = applyIntents(s, [buy])
    s = applyIntents(s, [placeAtGrass(s)])
    const id = s.world.city.entities[0].id // never staffed → 0 workers
    const { events } = simulate(s, [{ type: 'removeBuilding', entityId: id }], 0, steps)
    expect(events.some((e) => e.type === 'workerAssignmentChanged')).toBe(false)
  })
})

describe('structural sharing (D2)', () => {
  it('keeps unchanged branches identity-stable across a production tick', () => {
    let s = createInitialState(registry, 1)
    s = applyIntents(s, taps(25))
    s = applyIntents(s, [buy])
    s = applyIntents(s, [placeAtGrass(s)])
    s = applyIntents(s, staffFully(s.world.city.entities[0].id))

    const before = s
    const after = tick(before)

    expect(after).not.toBe(before)
    // M8: the read-only stats step advances the lifetime aggregate every tick, so `meta`
    // itself is no longer identity-stable — but its genuinely-untouched sub-branch (settings)
    // still is, and no sim step reads the stats slice, so the sim result is unaffected.
    expect(after.meta).not.toBe(before.meta)
    expect(after.meta.settings).toBe(before.meta.settings)
    expect(after.world.city.entities).toBe(before.world.city.entities) // no placement → same array ref
    expect(after.world.city.resources).not.toBe(before.world.city.resources) // wood changed → new ref
  })
})

describe('determinism replay (R7)', () => {
  const scriptedRun = (seed: number): GameState => {
    let s = createInitialState(registry, seed)
    s = applyIntents(s, taps(25))
    s = applyIntents(s, [buy])
    s = applyIntents(s, [placeAtGrass(s)])
    for (let i = 0; i < 10; i++) s = tick(s)
    return s
  }

  it('same seed + same intent log → identical state hash, twice', () => {
    expect(hashValue(scriptedRun(42))).toBe(hashValue(scriptedRun(42)))
  })

  it('a different seed yields a different state (seed is part of saved state)', () => {
    expect(hashValue(scriptedRun(42))).not.toBe(hashValue(scriptedRun(7)))
  })
})
