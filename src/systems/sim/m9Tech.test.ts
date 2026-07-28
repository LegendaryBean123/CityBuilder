// M9 acceptance: the technology tree end-to-end through the *real* tick pipeline — the same
// simulate() step live play, offline replay, and the determinism test share — proving the
// milestone's exit criteria as executable assertions:
//   • research is a deterministic intent (prereq DAG + fork exclusivity enforced in the sim);
//   • a modifier node reshapes production purely through the modifier stack;
//   • an unlock node makes its building available via the `techUnlocked` gate;
//   • research state persists across save/load; a pre-M9 save loads with nothing unlocked;
//   • offline replay applies unlocked-tech effects identically to live play;
//   • the same seed + intent log yields identical state, twice (determinism, R7).

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { computeOffline } from '../../persistence/offline'
import { serialize, deserialize } from '../../persistence/schema/save'
import { hashValue } from '../../utils/hash'
import { isBuildingUnlocked } from '../unlocks/unlocks'
import { productionRates } from '../production/production'
import {
  buildRegistry,
  RESEARCH,
  WOOD,
  GRASS,
  LUMBER_CAMP,
  FOUNDRY,
  IMPROVED_TOOLS,
  SCIENTIFIC_METHOD,
  ADVANCED_ENGINEERING,
  MECHANIZATION,
  CRAFTSMANSHIP,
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
const amount = (s: GameState, id: string): number => city(s).resources[id]?.amount ?? 0
const research = (techId: string): Intent[] => [{ type: 'researchTech', techId }]

/** Give the city a resource amount (test scaffolding). */
function setResource(s: GameState, id: string, value: number): GameState {
  const c = city(s)
  const row = c.resources[id] ?? { amount: 0, cap: 100_000 }
  return {
    ...s,
    world: {
      ...s.world,
      city: { ...c, resources: { ...c.resources, [id]: { ...row, amount: value } } },
    },
  }
}

function grassCell(s: GameState): { x: number; y: number } {
  const { map } = city(s)
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) if (map.tiles[y * map.width + x] === GRASS) return { x, y }
  return { x: 0, y: 0 }
}

/**
 * A state with one fully-staffed Lumber Camp, plenty of RP, and the given techs researched in
 * order (so a caller passing a prereq before its dependant unlocks the whole chain).
 */
function producingState(seed: number, ...techs: string[]): GameState {
  let s = inEra(createInitialState(registry, seed), TOWN)
  s = apply(
    s,
    Array.from({ length: 25 }, () => ({ type: 'tap' })),
  ) // wood to build
  s = apply(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }])
  const cell = grassCell(s)
  s = apply(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x: cell.x, y: cell.y }])
  const campId = city(s).entities[city(s).entities.length - 1].id
  s = apply(s, [{ type: 'assignWorker', entityId: campId }]) // fully staff (cap 2)
  s = apply(s, [{ type: 'assignWorker', entityId: campId }])
  s = setResource(s, RESEARCH, 500)
  for (const t of techs) s = apply(s, research(t))
  return s
}

describe('research is a deterministic intent through the pipeline', () => {
  it('unlocks the node, debits RP, and emits a techUnlocked event', () => {
    const start = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 100)
    const { state, events } = simulate(start, research(IMPROVED_TOOLS), 0, steps)
    expect(city(state).research.unlocked).toContain(IMPROVED_TOOLS)
    expect(amount(state, RESEARCH)).toBe(80) // 100 − 20
    expect(events).toContainEqual({ type: 'techUnlocked', techId: IMPROVED_TOOLS })
  })

  it('enforces the DAG: a node with an unmet prereq is a no-op (no unlock, no spend, no event)', () => {
    const start = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 100)
    const { state, events } = simulate(start, research(MECHANIZATION), 0, steps)
    expect(city(state).research.unlocked).not.toContain(MECHANIZATION)
    expect(amount(state, RESEARCH)).toBe(100)
    expect(events).not.toContainEqual({ type: 'techUnlocked', techId: MECHANIZATION })
  })

  it('enforces fork exclusivity: after one side, researching the other is a no-op', () => {
    let s = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 500)
    s = apply(s, research(IMPROVED_TOOLS))
    s = apply(s, research(MECHANIZATION))
    const spent = amount(s, RESEARCH)
    s = apply(s, research(CRAFTSMANSHIP)) // excluded — must do nothing
    expect(city(s).research.unlocked).not.toContain(CRAFTSMANSHIP)
    expect(amount(s, RESEARCH)).toBe(spent)
  })
})

describe('effects: modifier node reshapes production; unlock node gates a building', () => {
  it('researching Craftsmanship raises the Wood production rate (+25%)', () => {
    const withoutTech = producingState(7)
    // Craftsmanship gates on Improved Toolmaking (which boosts Tools, not Wood) — so the Wood
    // rate difference is Craftsmanship alone.
    const withTech = producingState(7, IMPROVED_TOOLS, CRAFTSMANSHIP)
    const rateBefore = productionRates(city(withoutTech), registry, spatial)[WOOD]
    const rateAfter = productionRates(city(withTech), registry, spatial)[WOOD]
    expect(rateAfter).toBeCloseTo(rateBefore * 1.25, 6)
  })

  it('the Foundry is locked until Advanced Engineering is researched (the tech→building gate)', () => {
    let s = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 500)
    expect(isBuildingUnlocked(FOUNDRY, city(s), registry)).toBe(false)
    s = apply(s, research(SCIENTIFIC_METHOD))
    s = apply(s, research(IMPROVED_TOOLS))
    s = apply(s, research(ADVANCED_ENGINEERING))
    expect(city(s).research.unlocked).toContain(ADVANCED_ENGINEERING)
    expect(isBuildingUnlocked(FOUNDRY, city(s), registry)).toBe(true)
  })
})

describe('determinism (R7): same seed + intent log → identical state, twice', () => {
  const run = (seed: number): GameState => {
    let s = setResource(inEra(createInitialState(registry, seed), TOWN), RESEARCH, 500)
    s = apply(s, research(SCIENTIFIC_METHOD))
    s = apply(s, research(IMPROVED_TOOLS))
    s = apply(s, research(MECHANIZATION))
    for (let i = 0; i < 10; i++) s = tick(s)
    return s
  }
  it('produces byte-identical state across two runs', () => {
    expect(hashValue(run(42))).toBe(hashValue(run(42)))
  })
})

describe('offline replay applies unlocked-tech effects identically to live play', () => {
  it('N live ticks and N offline ticks give the same state (tech modifier applied in both)', () => {
    const base = producingState(3, IMPROVED_TOOLS, CRAFTSMANSHIP)

    let live = base
    for (let i = 0; i < 30; i++) live = tick(live)

    const offline = computeOffline(base, 30_000, steps, registry).state

    expect(hashValue(offline)).toBe(hashValue(live))
    // And the research state itself survived the replay unchanged.
    expect(offline.world.city.research).toEqual(base.world.city.research)
  })

  it('offline production reflects the researched boost (more Wood than without the tech)', () => {
    const boosted = computeOffline(
      producingState(3, IMPROVED_TOOLS, CRAFTSMANSHIP),
      30_000,
      steps,
      registry,
    ).state
    const plain = computeOffline(producingState(3), 30_000, steps, registry).state
    expect(amount(boosted, WOOD)).toBeGreaterThan(amount(plain, WOOD))
  })
})

describe('persistence: research survives save/load; a pre-M9 save defaults to empty', () => {
  it('round-trips the unlocked set losslessly', () => {
    let s = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 500)
    s = apply(s, research(SCIENTIFIC_METHOD))
    s = apply(s, research(IMPROVED_TOOLS))
    const revived = deserialize(serialize(s, 1000), registry, 0).state
    expect(revived.world.city.research).toEqual(s.world.city.research)
  })

  it('a pre-M9 save (no research field) loads with nothing unlocked, not a crash', () => {
    let s = setResource(inEra(createInitialState(registry, 1), TOWN), RESEARCH, 100)
    s = apply(s, research(IMPROVED_TOOLS))
    const legacy = JSON.parse(serialize(s, 1000)) as {
      state: { world: { city: Record<string, unknown> } }
    }
    delete legacy.state.world.city.research
    const revived = deserialize(JSON.stringify(legacy), registry, 0).state
    expect(revived.world.city.research).toEqual({ unlocked: [] })
  })
})
