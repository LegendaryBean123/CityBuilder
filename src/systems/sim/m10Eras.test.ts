// M10 acceptance: eras and the advancement gate end-to-end through the *real* tick pipeline —
// the same simulate() step live play, offline replay, and the determinism test share — proving
// the milestone's exit criteria as executable assertions:
//   • the gate is satisfied by *played statistics*, accrued by the sim, not by scaffolded numbers
//   • advancing is a deterministic intent that emits `EraAdvanced`
//   • each era introduces a mechanic: the Village reveals refining, the Town reveals research
//     *and* switches on zoning, which re-scores a board that did not otherwise change
//   • era progress persists across save/load; a pre-M10 save loads on the first rung
//   • offline replay never advances an era by itself, and stays byte-identical to live play
//   • the same seed + intent log yields identical state, twice (determinism, R7)
//   • `eraTicks` — M8's reserved timing seam — is attributed to the era in force

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { computeOffline } from '../../persistence/offline'
import { serialize, deserialize } from '../../persistence/schema/save'
import { hashValue } from '../../utils/hash'
import { isBuildingUnlocked } from '../unlocks/unlocks'
import { productionRates } from '../production/production'
import { eraAvailability, eraProgressView } from '../eras'
import { eraDuration } from '../stats/queries'
import { techAvailability } from '../tech'
import {
  buildRegistry,
  GRASS,
  HOUSE,
  LUMBER_CAMP,
  SAWMILL,
  RESEARCH_LAB,
  WOOD,
  FOOD,
  STONE,
  PLANKS,
  TOOLS,
  IMPROVED_TOOLS,
  SETTLEMENT,
  VILLAGE,
  TOWN,
} from '../../content'
import { inEra } from '../../test/city'
import type { GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const spatial = createSpatialService()
const steps = createTickSteps(registry, spatial)

const apply = (s: GameState, intents: Intent[]): GameState => simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state
const city = (s: GameState) => s.world.city
const era = (s: GameState): string => city(s).era.currentId
const amount = (s: GameState, id: string): number => city(s).resources[id]?.amount ?? 0

/** Set a resource amount (scaffolding, so assertions land on eras rather than on grinding). */
function setResource(s: GameState, id: string, value: number): GameState {
  const c = city(s)
  const row = c.resources[id] ?? { amount: 0, cap: 1_000_000 }
  return {
    ...s,
    world: {
      ...s.world,
      city: { ...c, resources: { ...c.resources, [id]: { ...row, amount: value } } },
    },
  }
}

function setPopulation(s: GameState, population: number): GameState {
  return { ...s, world: { ...s.world, city: { ...city(s), population } } }
}

/** The first empty grass tile (every building here places on grass). */
function freeGrass(s: GameState): { x: number; y: number } {
  const c = city(s)
  const taken = new Set(c.entities.map((e) => `${e.position.x},${e.position.y}`))
  for (let y = 0; y < c.map.height; y++) {
    for (let x = 0; x < c.map.width; x++) {
      if (!taken.has(`${x},${y}`) && c.map.tiles[y * c.map.width + x] === GRASS) return { x, y }
    }
  }
  throw new Error('no free grass')
}

/** A free grass tile with no orthogonal neighbour at all — zoning-neutral ground. */
function isolatedGrass(s: GameState): { x: number; y: number } {
  const c = city(s)
  const taken = new Set(c.entities.map((e) => `${e.position.x},${e.position.y}`))
  for (let y = 0; y < c.map.height; y++) {
    for (let x = 0; x < c.map.width; x++) {
      if (taken.has(`${x},${y}`)) continue
      if (c.map.tiles[y * c.map.width + x] !== GRASS) continue
      const neighbours = [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`]
      if (neighbours.every((n) => !taken.has(n))) return { x, y }
    }
  }
  throw new Error('no isolated grass')
}

/** Buy → place → fully staff, through real intents. */
function build(s: GameState, defId: string, slots = 2): GameState {
  let next = apply(s, [{ type: 'buyBuilding', defId }])
  const { x, y } = freeGrass(next)
  next = apply(next, [{ type: 'placeBuilding', defId, x, y }])
  const entityId = city(next).entities[city(next).entities.length - 1].id
  for (let i = 0; i < slots; i++) next = apply(next, [{ type: 'assignWorker', entityId }])
  return next
}

/** A fed, staffed Settlement with a stocked ledger — the starting point for gate tests. */
function settlement(seed: number): GameState {
  let s = createInitialState(registry, seed)
  s = setPopulation(s, 40)
  s = setResource(s, FOOD, 100_000)
  s = setResource(s, WOOD, 100_000)
  s = setResource(s, STONE, 100_000)
  return s
}

describe('the gate is satisfied by statistics the simulation actually accrued', () => {
  it('opens only after real production is measured, then the intent advances the era', () => {
    // Three staffed Lumber Camps + a Farm, then time — production is *played*, not scaffolded,
    // so the totals the gate reads are the stats backbone's own fold of the tick's events.
    let s = settlement(101)
    s = build(s, LUMBER_CAMP)
    s = build(s, LUMBER_CAMP)
    s = build(s, LUMBER_CAMP)
    s = build(s, 'farm')

    expect(eraAvailability(city(s), registry)).toBe('locked')

    for (let i = 0; i < 200; i++) s = tick(s)

    // The gate now reads two satisfied conditions off `CityState.stats` — and nothing else.
    const view = eraProgressView(city(s), registry)
    expect(view.next?.metCount).toBeGreaterThanOrEqual(view.next!.requireAnyOf)
    expect(eraAvailability(city(s), registry)).toBe('available')

    const woodBefore = amount(s, WOOD)
    const { state: advanced, events } = simulate(s, [{ type: 'advanceEra' }], 0, steps)
    expect(era(advanced)).toBe(VILLAGE)
    expect(events).toContainEqual({ type: 'eraAdvanced', fromEraId: SETTLEMENT, toEraId: VILLAGE })
    // The Advancement Project's basket was paid.
    expect(amount(advanced, WOOD)).toBeLessThan(woodBefore)
  })

  it('an unmet gate is a silent no-op: no era change, no spend, no event', () => {
    const s = settlement(102)
    const { state, events } = simulate(s, [{ type: 'advanceEra' }], 0, steps)
    expect(era(state)).toBe(SETTLEMENT)
    expect(amount(state, WOOD)).toBe(amount(s, WOOD))
    expect(events.some((e) => e.type === 'eraAdvanced')).toBe(false)
  })
})

describe('each era introduces a mechanic, not a multiplier', () => {
  it('the Village reveals refining — and the sim, not just the UI, enforces the gate', () => {
    const settled = settlement(7)
    expect(isBuildingUnlocked(SAWMILL, city(settled), registry)).toBe(false)
    // The buy *transaction* refuses it too: an era gate is a progression contract, not a hidden
    // button. (Before M10 this check lived only in the UI.)
    expect(city(apply(settled, [{ type: 'buyBuilding', defId: SAWMILL }])).inventory[SAWMILL]).toBe(
      undefined,
    )

    const village = inEra(settled, VILLAGE)
    expect(isBuildingUnlocked(SAWMILL, city(village), registry)).toBe(true)
    expect(city(apply(village, [{ type: 'buyBuilding', defId: SAWMILL }])).inventory[SAWMILL]).toBe(
      1,
    )
  })

  it('the Town reveals research: the Lab and the whole tech tree open together', () => {
    const village = setResource(inEra(settlement(8), VILLAGE), TOOLS, 100)
    expect(isBuildingUnlocked(RESEARCH_LAB, city(village), registry)).toBe(false)
    expect(techAvailability(city(village), IMPROVED_TOOLS, registry)).toBe('locked')

    const town = setResource(inEra(village, TOWN), 'research', 500)
    expect(isBuildingUnlocked(RESEARCH_LAB, city(town), registry)).toBe(true)
    expect(techAvailability(city(town), IMPROVED_TOOLS, registry)).toBe('available')
  })

  it('the Town re-scores a board that did not change — the "re-solve your city" moment', () => {
    // A Sawmill wedged between two Houses: a perfectly reasonable Village layout.
    let s = setResource(inEra(settlement(9), VILLAGE), PLANKS, 100)
    s = build(s, HOUSE, 0)
    s = build(s, SAWMILL)
    s = build(s, HOUSE, 0)

    const villageRate = productionRates(city(s), registry, spatial)[PLANKS]

    // Charter the Town. Not one building moved, no worker was reassigned, nothing was spent on
    // production — and the same layout is now worth measurably less.
    const town = inEra(s, TOWN)
    expect(city(town).entities).toBe(city(s).entities)
    const townRate = productionRates(city(town), registry, spatial)[PLANKS]
    expect(townRate).toBeLessThan(villageRate)

    // …and re-solving it recovers the loss: move the mill somewhere with no neighbours and the
    // penalty is gone. The era created a *new optimisation problem*, not a tax.
    const millId = city(town).entities.find((e) => e.defId === SAWMILL)!.id
    const spot = isolatedGrass(town)
    const moved = apply(town, [{ type: 'moveBuilding', entityId: millId, x: spot.x, y: spot.y }])
    expect(productionRates(city(moved), registry, spatial)[PLANKS]).toBeCloseTo(villageRate, 10)
  })
})

describe('persistence (§8.3): era progress survives, and pre-M10 saves are welcome', () => {
  it('round-trips the current era losslessly', () => {
    const s = inEra(settlement(11), TOWN)
    const revived = deserialize(serialize(s, 1000), registry, 0).state
    expect(revived.world.city.era).toEqual({ currentId: TOWN })
  })

  it('a pre-M10 save (no era field) loads on the first rung, not a crash', () => {
    const legacy = JSON.parse(serialize(inEra(settlement(12), TOWN), 1000)) as {
      state: { world: { city: Record<string, unknown> } }
    }
    delete legacy.state.world.city.era
    const revived = deserialize(JSON.stringify(legacy), registry, 0).state
    expect(revived.world.city.era).toEqual({ currentId: SETTLEMENT })
  })

  it('a save naming an era the catalog no longer has falls back to the start', () => {
    const tampered = JSON.parse(serialize(settlement(13), 1000)) as {
      state: { world: { city: Record<string, unknown> } }
    }
    tampered.state.world.city.era = { currentId: 'byzantium' }
    const revived = deserialize(JSON.stringify(tampered), registry, 0).state
    expect(revived.world.city.era).toEqual({ currentId: SETTLEMENT })
  })
})

describe('determinism (R7) and offline replay', () => {
  /** A scripted run that plays into the Village through the real gate, then keeps ticking. */
  const scripted = (seed: number): GameState => {
    let s = settlement(seed)
    s = build(s, LUMBER_CAMP)
    s = build(s, LUMBER_CAMP)
    s = build(s, 'farm')
    for (let i = 0; i < 200; i++) s = tick(s)
    s = apply(s, [{ type: 'advanceEra' }])
    s = build(s, SAWMILL)
    for (let i = 0; i < 30; i++) s = tick(s)
    return s
  }

  it('same seed + intent log → identical state hash, twice (era progression included)', () => {
    const a = scripted(2024)
    const b = scripted(2024)
    expect(era(a)).toBe(VILLAGE) // the run really did advance
    expect(hashValue(a)).toBe(hashValue(b))
  })

  it('offline replay equals live play tick for tick', () => {
    const base = scripted(555)
    let live = base
    for (let i = 0; i < 60; i++) live = tick(live)
    const offline = computeOffline(base, 60_000, steps, registry).state
    expect(hashValue(offline)).toBe(hashValue(live))
  })

  it('offline never advances an era on its own — the milestone waits for the player', () => {
    // A city sitting on a fully-satisfied gate, left alone for the full 4h catch-up.
    let s = settlement(777)
    s = build(s, LUMBER_CAMP)
    s = build(s, LUMBER_CAMP)
    s = build(s, 'farm')
    for (let i = 0; i < 200; i++) s = tick(s)
    expect(eraAvailability(city(s), registry)).toBe('available')

    const away = computeOffline(s, 4 * 60 * 60 * 1000, steps, registry).state
    expect(era(away)).toBe(SETTLEMENT)
    // And the gate is still open when they come back — nothing was consumed by waiting.
    expect(eraAvailability(city(away), registry)).toBe('available')
  })
})

describe('era timing fills M8’s reserved seam', () => {
  it('attributes ticks to the era in force, live and offline alike', () => {
    let s = settlement(31)
    for (let i = 0; i < 10; i++) s = tick(s)
    expect(eraDuration(city(s).stats, SETTLEMENT)).toBe(10)
    expect(eraDuration(city(s).stats, VILLAGE)).toBe(0)

    const village = inEra(s, VILLAGE)
    const later = computeOffline(village, 25_000, steps, registry).state
    expect(eraDuration(later.world.city.stats, SETTLEMENT)).toBe(10) // unchanged
    expect(eraDuration(later.world.city.stats, VILLAGE)).toBe(25)
    // The lifetime copy accrues in step with the per-run one (both from the one reducer).
    expect(eraDuration(later.meta.stats, VILLAGE)).toBe(25)
  })
})
