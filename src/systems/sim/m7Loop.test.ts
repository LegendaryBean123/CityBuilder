// The M7 acceptance test: production *chains* end-to-end with no UI and no developer
// intervention — Wood → (Sawmill) → Planks → (Workshop, + Stone) → Tools → a higher-tier
// building — proving the milestone's success criteria as executable assertions:
//   • recipes consume inputs and emit outputs correctly, through the same simulate() step
//   • a multi-input factory (Workshop) needs *both* inputs, and starves without them
//   • the chain gates itself *in order* via data-driven unlocks (Sawmill → Workshop → Town Hall)
//   • the chain is deterministic (same seed + intent log → identical hash) and replays
//     identically offline (offline = "run N more ticks", never a second formula)
// Everything here is added content + recipes; the engine tick is untouched (D23).

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { computeOffline } from '../../persistence/offline'
import { hashValue } from '../../utils/hash'
import {
  buildRegistry,
  LUMBER_CAMP,
  QUARRY,
  SAWMILL,
  WORKSHOP,
  TOWN_HALL,
  WOOD,
  FOOD,
  STONE,
  PLANKS,
  TOOLS,
  GRASS,
  SETTLEMENT,
  VILLAGE,
} from '../../content'
import { inEra } from '../../test/city'
import { isBuildingUnlocked } from '../unlocks/unlocks'
import { workforceCapacity } from '../citizens/citizens'
import type { GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const sharedSpatial = createSpatialService()
const steps = createTickSteps(registry, sharedSpatial)

const apply = (s: GameState, intents: Intent[]): GameState => simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state
const city = (s: GameState) => s.world.city
const amount = (s: GameState, id: string): number => city(s).resources[id]?.amount ?? 0

/** Directly set a resource amount (test scaffolding — tops up raws so the assertions stay on chains). */
function setResource(s: GameState, id: string, value: number): GameState {
  const c = city(s)
  const row = c.resources[id]
  return {
    ...s,
    world: {
      ...s.world,
      city: { ...c, resources: { ...c.resources, [id]: { ...row, amount: value } } },
    },
  }
}

/** Give the city a large workforce (scaffolding) so staffing never gates the chain assertions. */
function setPopulation(s: GameState, population: number): GameState {
  return { ...s, world: { ...s.world, city: { ...city(s), population } } }
}

/** A well-provisioned starting point: big workforce + fed + raw stockpiles, so the assertions
 *  land on chain *mechanics* (recipes, gating, determinism) rather than on grinding raws.
 *  `era` defaults to the Village — the era that reveals the refining tier (M10) — since that is
 *  the context every chain assertion below is about; the era gate itself is tested in M10's suite. */
function provisioned(seed: number, era: string = VILLAGE): GameState {
  let s = createInitialState(registry, seed)
  s = inEra(s, era)
  s = setPopulation(s, 40)
  s = setResource(s, FOOD, 100000) // no famine → workers stay assigned through the run
  s = setResource(s, WOOD, 100000)
  s = setResource(s, STONE, 100000)
  return s
}

/** First empty grass tile (all M7 buildings place on grass). */
function firstFreeGrass(s: GameState): { x: number; y: number } {
  const c = city(s)
  const occupied = new Set(c.entities.map((e) => `${e.position.x},${e.position.y}`))
  for (let y = 0; y < c.map.height; y++) {
    for (let x = 0; x < c.map.width; x++) {
      if (occupied.has(`${x},${y}`)) continue
      if (c.map.tiles[y * c.map.width + x] === GRASS) return { x, y }
    }
  }
  throw new Error('no free grass')
}

/** Buy, place on free grass, fully staff, and return the new entity id. */
function buyPlaceStaff(s: GameState, defId: string): { state: GameState; entityId: string } {
  let next = apply(s, [{ type: 'buyBuilding', defId }])
  const { x, y } = firstFreeGrass(next)
  next = apply(next, [{ type: 'placeBuilding', defId, x, y }])
  const entityId = city(next).entities[city(next).entities.length - 1].id
  const cap = workforceCapacity(registry.findBuilding(defId))
  for (let i = 0; i < cap; i++) next = apply(next, [{ type: 'assignWorker', entityId }])
  return { state: next, entityId }
}

describe('M7 acceptance — production chains, self-gating and deterministic, no dev intervention', () => {
  it('runs Wood → Planks → Tools end-to-end, gated in order by data-driven unlocks', () => {
    // ── UNLOCK gate 1: refining is the Village's reveal (M10) — in the Settlement there is no
    // Sawmill to be had, no matter how much has been built. ──
    let s = provisioned(7777, SETTLEMENT)
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, QUARRY).state
    expect(city(s).entities).toHaveLength(4)
    expect(isBuildingUnlocked(SAWMILL, city(s), registry)).toBe(false)

    // Charter the Village and the whole refining tier appears at once.
    s = inEra(s, VILLAGE)
    expect(isBuildingUnlocked(SAWMILL, city(s), registry)).toBe(true)

    // ── UNLOCK gate 2: the Workshop can't open until Planks physically exist. ──
    expect(isBuildingUnlocked(WORKSHOP, city(s), registry)).toBe(false)

    // ── CHAIN 1: place a staffed Sawmill and run time — it mills Wood into Planks. ──
    const woodBefore = amount(s, WOOD)
    s = buyPlaceStaff(s, SAWMILL).state
    for (let i = 0; i < 12; i++) s = tick(s)
    expect(amount(s, PLANKS)).toBeGreaterThanOrEqual(10) // 1 Plank/s × ~12s, from the recipe
    expect(amount(s, WOOD)).toBeLessThan(woodBefore) // Wood was consumed by the recipe

    // Planks now exist → the Workshop unlocks (a resourceAmount gate on a refined good).
    expect(isBuildingUnlocked(WORKSHOP, city(s), registry)).toBe(true)
    // Town Hall still locked — no Tools yet.
    expect(isBuildingUnlocked(TOWN_HALL, city(s), registry)).toBe(false)

    // ── CHAIN 2: place the multi-input Workshop — it forges Planks + Stone into Tools. ──
    // Top up Planks so the purchase (20 Planks + 20 Stone) doesn't drain the running chain;
    // the *production* of Tools below is still entirely the recipe at work.
    s = setResource(s, PLANKS, 100)
    s = buyPlaceStaff(s, WORKSHOP).state
    for (let i = 0; i < 20; i++) s = tick(s)
    expect(amount(s, TOOLS)).toBeGreaterThanOrEqual(15) // the multi-input factory produced the capstone good

    // ── UNLOCK gate 3: Tools now exist → the higher-tier Town Hall unlocks and is bought with
    // the refined goods the chain produced (15 Tools + 30 Planks) — "Planks/Tools → higher-tier building". ──
    expect(isBuildingUnlocked(TOWN_HALL, city(s), registry)).toBe(true)
    const { state: withHall } = buyPlaceStaff(s, TOWN_HALL)
    expect(city(withHall).entities.some((e) => e.defId === TOWN_HALL)).toBe(true)
  })

  it('a multi-input Workshop starves (makes no Tools) when Stone runs out', () => {
    let s = provisioned(11)
    s = setResource(s, PLANKS, 100) // afford the purchase (20 Planks + 20 Stone)
    s = buyPlaceStaff(s, WORKSHOP).state

    // Now pull one input out from under it: zero the Stone. The multi-input recipe halts.
    s = setResource(s, STONE, 0)
    const toolsBefore = amount(s, TOOLS)
    const planksBefore = amount(s, PLANKS)
    for (let i = 0; i < 5; i++) s = tick(s)
    expect(amount(s, TOOLS)).toBe(toolsBefore) // no Tools without Stone
    expect(amount(s, PLANKS)).toBe(planksBefore) // and the Planks are not wasted (nothing consumed)
  })
})

describe('M7 determinism & offline replay', () => {
  /** A scripted chain run (deterministic top-ups + a fixed intent log) for hashing. */
  const scriptedChain = (seed: number): GameState => {
    let s = provisioned(seed)
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, QUARRY).state
    s = buyPlaceStaff(s, SAWMILL).state
    for (let i = 0; i < 15; i++) s = tick(s)
    s = setResource(s, PLANKS, 100)
    s = buyPlaceStaff(s, WORKSHOP).state
    for (let i = 0; i < 15; i++) s = tick(s)
    return s
  }

  it('same seed + same intent log → identical state hash, twice (chains are deterministic)', () => {
    expect(hashValue(scriptedChain(2024))).toBe(hashValue(scriptedChain(2024)))
  })

  it('offline replay of a chain equals stepping the same ticks live (one code path)', () => {
    // Build a running chain, then compare: N live ticks vs computeOffline(N seconds).
    let s = provisioned(555)
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, LUMBER_CAMP).state
    s = buyPlaceStaff(s, QUARRY).state
    s = buyPlaceStaff(s, SAWMILL).state
    for (let i = 0; i < 15; i++) s = tick(s) // build up a Planks buffer
    s = setResource(s, PLANKS, 100)
    s = buyPlaceStaff(s, WORKSHOP).state

    const N = 30
    let live = s
    for (let i = 0; i < N; i++) live = tick(live)

    const offline = computeOffline(s, N * 1000, steps, registry).state

    // The two paths agree exactly across the whole chain (Wood, Planks, Stone, Tools).
    for (const id of [WOOD, PLANKS, STONE, TOOLS]) {
      expect(offline.world.city.resources[id].amount).toBeCloseTo(
        live.world.city.resources[id].amount,
        6,
      )
    }
    expect(hashValue(offline)).toBe(hashValue(live))
    // And the chain actually produced the capstone good during catch-up.
    expect(offline.world.city.resources[TOOLS].amount).toBeGreaterThan(0)
  })
})
