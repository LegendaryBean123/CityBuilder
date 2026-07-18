// The M4 acceptance test: the retention loop end-to-end with no UI and no developer
// intervention —  Buy More → Expand → Rearrange → Unlock → Repeat  — proving the
// milestone's success criteria as executable assertions:
//   • two adjacency systems (terrain + Market radius) coexist through the modifier stack
//   • land expansion functions (board grows, existing layout preserved)
//   • unlock progression is entirely data-driven (Quarry @ 3 buildings, Market @ pop 8)
// It drives the same simulate() step the live loop and offline replay use.

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, FARM, HOUSE, QUARRY, MARKET, WOOD, STONE } from '../../content'
import { isBuildingUnlocked } from '../unlocks/unlocks'
import { entityProduction } from '../production/production'
import { MARKET_MODIFIER_TYPE } from '../placement/market'
import type { GameState, GridPosition } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const sharedSpatial = createSpatialService()
const steps = createTickSteps(registry, sharedSpatial)

const apply = (s: GameState, intents: Intent[]): GameState => simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state
const city = (s: GameState) => s.world.city

/** Grant Wood directly (test scaffolding to reach later loop stages quickly). */
function grantWood(s: GameState, amount: number): GameState {
  return apply(
    s,
    Array.from({ length: amount }, () => ({ type: 'tap' as const })),
  )
}

/**
 * Directly set a resource amount (test scaffolding). This test proves M4's *loop
 * mechanics* — unlock gates, the second adjacency system, and expansion — so the
 * economy is topped up rather than grinding Stone, keeping the assertions on M4.
 */
function setResource(s: GameState, id: string, amount: number): GameState {
  const c = city(s)
  const row = c.resources[id]
  return {
    ...s,
    world: { ...s.world, city: { ...c, resources: { ...c.resources, [id]: { ...row, amount } } } },
  }
}

/** First empty, buildable grass tile (buildable == not water; simple occupancy check). */
function firstFreeGrass(s: GameState): { x: number; y: number } {
  const c = city(s)
  const occupied = new Set(c.entities.map((e) => `${e.position.x},${e.position.y}`))
  for (let y = 0; y < c.map.height; y++) {
    for (let x = 0; x < c.map.width; x++) {
      if (occupied.has(`${x},${y}`)) continue
      if (c.map.tiles[y * c.map.width + x] === 'grass') return { x, y }
    }
  }
  throw new Error('no free grass')
}

/** A free, buildable grass tile within Chebyshev `radius` of `center` (excluding it). */
function freeGrassNear(s: GameState, center: GridPosition, radius: number): GridPosition | null {
  const c = city(s)
  const occupied = new Set(c.entities.map((e) => `${e.position.x},${e.position.y}`))
  for (const p of sharedSpatial
    .index(c.map, c.entities)
    .tilesInRadius(center.x, center.y, radius)) {
    if (p.x === center.x && p.y === center.y) continue
    if (occupied.has(`${p.x},${p.y}`)) continue
    if (c.map.tiles[p.y * c.map.width + p.x] === 'grass') return p
  }
  return null
}

/** Buy, place on free grass, and return the new entity id. */
function buyAndPlace(s: GameState, defId: string): { state: GameState; entityId: string } {
  let next = apply(s, [{ type: 'buyBuilding', defId }])
  const { x, y } = firstFreeGrass(next)
  next = apply(next, [{ type: 'placeBuilding', defId, x, y }])
  const entityId = city(next).entities[city(next).entities.length - 1].id
  return { state: next, entityId }
}

describe('M4 acceptance — Buy More → Expand → Rearrange → Unlock, no dev intervention', () => {
  it('runs the full retention loop with data-driven unlocks and two adjacency systems', () => {
    let s = createInitialState(registry, 4242)

    // ── UNLOCK gate 1: Quarry is locked until 3 buildings exist. ──
    expect(isBuildingUnlocked(QUARRY, city(s), registry)).toBe(false)

    // ── BUY MORE: gather and place three starter buildings. ──
    s = grantWood(s, 120)
    s = buyAndPlace(s, LUMBER_CAMP).state
    s = buyAndPlace(s, FARM).state
    const house1 = buyAndPlace(s, HOUSE)
    s = house1.state
    expect(city(s).entities).toHaveLength(3)

    // ── UNLOCK: three buildings placed → the Quarry is now available (data-driven). ──
    expect(isBuildingUnlocked(QUARRY, city(s), registry)).toBe(true)
    s = grantWood(s, 40)
    s = buyAndPlace(s, QUARRY).state
    expect(city(s).entities).toHaveLength(4)

    // ── UNLOCK gate 2: Market is locked until population 8. Grow toward it by
    // staffing farms + houses and running time (food + housing → growth). ──
    expect(isBuildingUnlocked(MARKET, city(s), registry)).toBe(false)

    // Build enough housing (population target 8 needs housing ≥ 8) and a staffed farm.
    s = grantWood(s, 200)
    s = buyAndPlace(s, HOUSE).state // +4 housing (8 total)
    const farm2 = buyAndPlace(s, FARM)
    s = farm2.state

    // Staff both farms fully so food outpaces consumption and population climbs.
    const farms = city(s).entities.filter((e) => e.defId === FARM)
    for (const f of farms) s = apply(s, [{ type: 'assignWorker', entityId: f.id }])
    // Assign remaining idle citizens to farms too (fill the slots that exist).
    for (const f of farms) s = apply(s, [{ type: 'assignWorker', entityId: f.id }])

    // Run time until the Market unlocks (population reaches 8) — capped so a bug can't hang.
    let guard = 0
    while (!isBuildingUnlocked(MARKET, city(s), registry) && guard++ < 5000) s = tick(s)
    expect(isBuildingUnlocked(MARKET, city(s), registry)).toBe(true)
    expect(city(s).population).toBeGreaterThanOrEqual(8)

    // ── Buy the Market (needs Wood + Stone — the Quarry economy is what gates it). ──
    s = setResource(s, WOOD, 100)
    s = setResource(s, STONE, 40)
    s = apply(s, [{ type: 'buyBuilding', defId: MARKET }])
    expect(city(s).inventory[MARKET]).toBe(1)

    // ── REARRANGE: place the Market so its radius aura covers the Lumber Camp, and
    // verify the SECOND adjacency system boosts that producer through the stack. ──
    const camp = city(s).entities.find((e) => e.defId === LUMBER_CAMP)!
    const marketTile = freeGrassNear(s, camp.position, 2)
    expect(marketTile).not.toBeNull() // a coverable tile exists near the camp
    s = apply(s, [{ type: 'placeBuilding', defId: MARKET, x: marketTile!.x, y: marketTile!.y }])
    expect(city(s).entities.some((e) => e.defId === MARKET)).toBe(true)

    const boostedCamp = city(s).entities.find((e) => e.defId === LUMBER_CAMP)!
    const outputs = entityProduction(boostedCamp, city(s), registry, sharedSpatial)
    const hasMarketBonus = outputs[0]?.modifiers.some((m) => m.type === MARKET_MODIFIER_TYPE)
    expect(hasMarketBonus).toBe(true) // two adjacency systems coexist through the modifier stack

    // ── EXPAND: the space brake — grow the board and confirm the layout survives. ──
    const entitiesBefore = city(s).entities.length
    const widthBefore = city(s).map.width
    const positionsBefore = city(s).entities.map((e) => `${e.id}@${e.position.x},${e.position.y}`)
    s = setResource(s, WOOD, 100000)
    s = setResource(s, STONE, 100000)
    s = apply(s, [{ type: 'expandLand' }])
    expect(city(s).map.width).toBeGreaterThan(widthBefore)
    // Nothing was lost or moved by the expansion (Rearrange-safe).
    expect(city(s).entities).toHaveLength(entitiesBefore)
    expect(city(s).entities.map((e) => `${e.id}@${e.position.x},${e.position.y}`)).toEqual(
      positionsBefore,
    )

    // ── REPEAT: the board is bigger, unlocks are live, and the loop can continue. ──
    expect(isBuildingUnlocked(MARKET, city(s), registry)).toBe(true)
  })
})
