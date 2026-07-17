// The M3 acceptance test: the *complete* core loop end-to-end with no UI and no
// developer intervention, exactly as the exit criteria state it —
//   gather → buy → place → staff → produce → reinvest
// plus the population loop (food + housing → growth). Drives the same simulate()
// step the live loop, offline replay, and every other test use.

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, FARM, HOUSE, WOOD, FOOD } from '../../content'
import { plainGrassTile } from '../../test/board'
import type { GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

const apply = (s: GameState, intents: Intent[]): GameState => simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state
const city = (s: GameState) => s.world.city
const woodOf = (s: GameState) => city(s).resources[WOOD].amount
const foodOf = (s: GameState) => city(s).resources[FOOD].amount

/** Place an owned building on a free plain-grass tile and return the new entity id. */
function placeOnGrass(s: GameState, defId: string): { state: GameState; entityId: string } {
  const { x, y } = firstFreeGrass(s)
  const next = apply(s, [{ type: 'placeBuilding', defId, x, y }])
  const entityId = next.world.city.entities[next.world.city.entities.length - 1].id
  return { state: next, entityId }
}

/** A plain-grass tile not already occupied (the acceptance test places several buildings). */
function firstFreeGrass(s: GameState): { x: number; y: number } {
  const occupied = new Set(city(s).entities.map((e) => `${e.position.x},${e.position.y}`))
  const map = city(s).map
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (occupied.has(`${x},${y}`)) continue
      const t = map.tiles[y * map.width + x]
      // Reuse plainGrassTile's definition of "grass with no forest neighbour" only for
      // the first camp; for the rest any empty buildable grass is fine.
      if (t === 'grass') return { x, y }
    }
  }
  throw new Error('no free grass')
}

describe('M3 acceptance — the full loop with no dev intervention', () => {
  it('gather → buy → place → staff → produce → reinvest, and population grows on food + housing', () => {
    let s = createInitialState(registry, 4242)
    expect(city(s).population).toBe(3) // founder citizens

    // ── Gather: tap to a Wood stockpile (dt=0 → no time passes, no food drain). ──
    s = apply(
      s,
      Array.from({ length: 100 }, () => ({ type: 'tap' as const })),
    )
    expect(woodOf(s)).toBe(100)

    // ── Buy: a Lumber Camp, a Farm, and a House (25 + 20 + 30 = 75 Wood). ──
    s = apply(s, [
      { type: 'buyBuilding', defId: LUMBER_CAMP },
      { type: 'buyBuilding', defId: FARM },
      { type: 'buyBuilding', defId: HOUSE },
    ])
    expect(woodOf(s)).toBe(25)

    // ── Place: the camp on a *forest-free* tile (base rate), the others on grass. ──
    const camp = plainGrassTile(city(s).map)
    s = apply(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x: camp.x, y: camp.y }])
    const campId = city(s).entities[0].id
    const farm = placeOnGrass(s, FARM)
    s = farm.state
    const house = placeOnGrass(s, HOUSE)
    s = house.state
    expect(city(s).entities).toHaveLength(3)

    // ── Staff: 3 founders → 2 on the camp (full), 1 on the farm (half). ──
    s = apply(s, [
      { type: 'assignWorker', entityId: campId },
      { type: 'assignWorker', entityId: campId },
      { type: 'assignWorker', entityId: farm.entityId },
    ])
    expect(city(s).entities.find((e) => e.id === campId)!.workers).toBe(2)
    expect(city(s).entities.find((e) => e.id === farm.entityId)!.workers).toBe(1)

    // ── Produce: run time. Camp makes 1 Wood/s; the half-staffed Farm nets +Food. ──
    const woodBefore = woodOf(s)
    for (let i = 0; i < 30; i++) s = tick(s)
    expect(woodOf(s)).toBeGreaterThan(woodBefore) // Wood accrued from staffing
    expect(foodOf(s)).toBeGreaterThan(0) // Farm out-produced consumption

    // ── Population grows toward the House's capacity (4) on the food surplus. ──
    expect(city(s).population).toBeGreaterThan(3)
    expect(city(s).population).toBeLessThanOrEqual(4)

    // ── Reinvest: the Wood produced can buy another building — the loop closes. ──
    const before = woodOf(s)
    expect(before).toBeGreaterThanOrEqual(25)
    s = apply(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }])
    expect(city(s).inventory[LUMBER_CAMP]).toBe(1)
    expect(woodOf(s)).toBe(before - 25)
  })
})
