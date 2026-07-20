// Land expansion (M4) — the space brake. These assert the board grows correctly and,
// crucially, that growth is *origin-preserving* (existing tiles and entity coords are
// untouched) and *deterministic*, and that it integrates with the cost curve, the max
// cap, spatial caching, and pending spatial-undo without corrupting any of them.

import { describe, it, expect } from 'vitest'
import {
  EXPANSION_STEP,
  MAX_BOARD_SIZE,
  canExpandLand,
  expandLand,
  growMap,
  isBoardMaxed,
  landExpansionCost,
} from './land'
import { terrainAt } from './mapGen'
import { placeBuilding, undoSpatial } from './placement'
import { createInitialCity } from '../sim/pipeline'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { toIndex } from '../../engine/spatial/grid'
import { buildRegistry, LUMBER_CAMP, WOOD, STONE, GRASS } from '../../content'
import type { CityState } from '../../types/state'

const registry = buildRegistry()

/**
 * A fresh 8×8 city topped up with resources so expansion is affordable, on an
 * all-grass board so (0,0) is guaranteed buildable for the placement/undo cases.
 * The RNG comes from real generation so determinism is still exercised.
 */
function richCity(seed = 7): CityState {
  const city = createInitialCity(registry, seed)
  const tiles = new Array<string>(city.map.width * city.map.height).fill(GRASS)
  return {
    ...city,
    map: { ...city.map, tiles },
    resources: {
      ...city.resources,
      [WOOD]: { amount: 100000, cap: 1_000_000 },
      [STONE]: { amount: 100000, cap: 1_000_000 },
    },
    inventory: { [LUMBER_CAMP]: 1 },
  }
}

describe('land expansion — origin-preserving board growth (M4)', () => {
  it('grows the board by EXPANSION_STEP in each dimension and debits the cost', () => {
    const before = richCity()
    const cost = landExpansionCost(before)!
    const { city, ok } = expandLand(before)
    expect(ok).toBe(true)
    expect(city.map.width).toBe(before.map.width + EXPANSION_STEP)
    expect(city.map.height).toBe(before.map.height + EXPANSION_STEP)
    expect(city.map.tiles.length).toBe(city.map.width * city.map.height)
    expect(city.resources[WOOD].amount).toBe(before.resources[WOOD].amount - cost[WOOD])
    expect(city.resources[STONE].amount).toBe(before.resources[STONE].amount - cost[STONE])
  })

  it('preserves every existing tile at its (x,y) — nothing already on the board moves', () => {
    const before = richCity()
    const { city } = expandLand(before)
    for (let y = 0; y < before.map.height; y++) {
      for (let x = 0; x < before.map.width; x++) {
        const oldTerrain = before.map.tiles[toIndex(x, y, before.map.width)]
        const newTerrain = city.map.tiles[toIndex(x, y, city.map.width)]
        expect(newTerrain).toBe(oldTerrain)
      }
    }
  })

  it('keeps placed entities at their coordinates and in-bounds after expansion', () => {
    const spatial = createSpatialService()
    const placed = placeBuilding(richCity(), LUMBER_CAMP, 0, 0, registry, spatial).city
    const entityBefore = placed.entities[0]
    const { city } = expandLand(placed)
    const entityAfter = city.entities.find((e) => e.id === entityBefore.id)!
    expect(entityAfter.position).toEqual(entityBefore.position)
    expect(entityAfter.position.x).toBeLessThan(city.map.width)
    expect(entityAfter.position.y).toBeLessThan(city.map.height)
  })

  it('a pending spatial-undo entry still applies correctly after expansion (D5 integration)', () => {
    const spatial = createSpatialService()
    const placed = placeBuilding(richCity(), LUMBER_CAMP, 0, 0, registry, spatial).city
    expect(placed.undo.length).toBe(1)
    const expanded = expandLand(placed)
    // Undo the placement that happened *before* the board grew — it must still resolve.
    const undone = undoSpatial(expanded.city)
    expect(undone.ok).toBe(true)
    expect(undone.city.entities).toHaveLength(0)
    expect(undone.city.inventory[LUMBER_CAMP]).toBe(1)
  })

  it('escalates cost with each expansion purchased', () => {
    const c0 = richCity()
    const cost0 = landExpansionCost(c0)!
    const c1 = expandLand(c0).city
    const cost1 = landExpansionCost(c1)!
    expect(cost1[WOOD]).toBeGreaterThan(cost0[WOOD])
    expect(cost1[STONE]).toBeGreaterThan(cost0[STONE])
  })

  it('stops at the maximum board size (the brake), refusing further expansion', () => {
    let city = richCity()
    let guard = 0
    while (canExpandLand(city) && guard++ < 20) city = expandLand(city).city
    expect(city.map.width).toBeLessThanOrEqual(MAX_BOARD_SIZE)
    expect(city.map.width + EXPANSION_STEP).toBeGreaterThan(MAX_BOARD_SIZE)
    expect(isBoardMaxed(city)).toBe(true)
    // A maxed board returns ok=false and is unchanged (identity preserved).
    const attempt = expandLand(city)
    expect(attempt.ok).toBe(false)
    expect(attempt.city).toBe(city)
    expect(landExpansionCost(city)).toBeNull()
  })

  it('is unaffordable when resources are short (returns unchanged)', () => {
    const poor = createInitialCity(registry, 7) // no resource top-up
    expect(canExpandLand(poor)).toBe(false)
    const attempt = expandLand(poor)
    expect(attempt.ok).toBe(false)
    expect(attempt.city).toBe(poor)
  })

  it('is deterministic: same board + same rng → identical frontier terrain', () => {
    const a = expandLand(richCity(7)).city
    const b = expandLand(richCity(7)).city
    expect(a.map).toEqual(b.map)
    expect(a.rng).toEqual(b.rng)
  })

  it('growMap consumes no rng draws (frontier is sampled from the coordinate field)', () => {
    const before = richCity(7)
    const { rng } = growMap(before.map, EXPANSION_STEP, EXPANSION_STEP, before.rng)
    expect(rng).toEqual(before.rng) // cursor and seed both unchanged
  })

  it('terrain is continuous across the seam: the frontier reveals more of the same field', () => {
    // The user-visible win — after expanding, every new frontier tile equals what the
    // shared terrainAt(seed, x, y) field predicts, so a forest clump or river that
    // reached the old edge keeps going into the new land instead of stopping.
    const before = richCity(7) // a real generated board (not the all-grass override)
    const gen = createInitialCity(registry, 7)
    const seed = gen.rng.seed
    const grown = growMap(gen.map, EXPANSION_STEP, EXPANSION_STEP, gen.rng).map
    for (let y = 0; y < grown.height; y++) {
      for (let x = 0; x < grown.width; x++) {
        const isFrontier = x >= gen.map.width || y >= gen.map.height
        if (isFrontier) {
          expect(grown.tiles[toIndex(x, y, grown.width)]).toBe(terrainAt(seed, x, y))
        }
      }
    }
    expect(before.map.width).toBe(gen.map.width) // sanity: richCity is same-size as gen
  })

  it('invalidates the spatial cache: the index reflects the larger board (D10 map-identity)', () => {
    const spatial = createSpatialService()
    const before = richCity()
    // Warm the cache for the old board.
    expect(spatial.index(before.map, before.entities).dims.width).toBe(before.map.width)
    const after = expandLand(before).city
    // Same entities array identity, new map object → cache miss → rebuilt at new size.
    expect(spatial.index(after.map, after.entities).dims.width).toBe(after.map.width)
  })
})
