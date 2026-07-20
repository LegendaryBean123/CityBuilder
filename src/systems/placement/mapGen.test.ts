import { describe, it, expect } from 'vitest'
import { generateMap, terrainAt, BOARD_WIDTH, BOARD_HEIGHT } from './mapGen'
import { createRngState } from '../../engine/rng/rng'
import { FOREST, GRASS, ROCK, WATER } from '../../content'

const KNOWN = new Set([GRASS, FOREST, ROCK, WATER])
const gen = (seed: number) => generateMap(BOARD_WIDTH, BOARD_HEIGHT, createRngState(seed))

describe('map generation (P2, deterministic)', () => {
  it('same seed → identical map, twice', () => {
    expect(gen(1234).map).toEqual(gen(1234).map)
  })

  it('different seeds → different maps', () => {
    expect(gen(1).map.tiles).not.toEqual(gen(2).map.tiles)
  })

  it('consumes no RNG draws: terrain is a pure function of the seed, cursor untouched', () => {
    // Coordinate-based noise reads only rng.seed; it never draws from the stream, so
    // generation leaves the cursor at 0 and later sim draws are unaffected by the map.
    const { rng } = gen(1234)
    expect(rng.cursor).toBe(0)
    expect(rng.seed).toBe(createRngState(1234).seed)
  })

  it('terrainAt is a pure function of (seed, x, y) and agrees with the generated tiles', () => {
    const seed = createRngState(1234).seed
    expect(terrainAt(seed, 3, 5)).toBe(terrainAt(seed, 3, 5)) // reproducible
    // Every generated tile matches the field (modulo the zero-forest playability net,
    // which can only *add* forest — so any non-forest tile must match exactly).
    const { map } = gen(1234)
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const field = terrainAt(seed, x, y)
        const tile = map.tiles[y * map.width + x]
        if (tile !== FOREST) expect(tile).toBe(field)
      }
    }
  })

  it('produces a well-formed board: right size, all tiles are known terrain', () => {
    const { map } = gen(42)
    expect(map.width).toBe(BOARD_WIDTH)
    expect(map.height).toBe(BOARD_HEIGHT)
    expect(map.tiles).toHaveLength(BOARD_WIDTH * BOARD_HEIGHT)
    expect(map.tiles.every((t) => KNOWN.has(t))).toBe(true)
  })

  it('rivers flow: water forms one orthogonally-connected path, not scattered dots', () => {
    // The whole point of the rewrite — a river must not "just stop". For every seed
    // that has water, all water tiles form a single 4-connected component.
    const connectedComponents = (map: { width: number; height: number; tiles: string[] }) => {
      const seen = new Set<number>()
      let components = 0
      const water = (x: number, y: number) =>
        x >= 0 &&
        y >= 0 &&
        x < map.width &&
        y < map.height &&
        map.tiles[y * map.width + x] === WATER
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (!water(x, y) || seen.has(y * map.width + x)) continue
          components++
          const stack = [[x, y]]
          while (stack.length) {
            const [cx, cy] = stack.pop()!
            const k = cy * map.width + cx
            if (seen.has(k) || !water(cx, cy)) continue
            seen.add(k)
            stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1])
          }
        }
      }
      return components
    }
    let sawAnyRiver = false
    for (const seed of [1, 2, 3, 42, 777, 0x5eed, 8, 99, 2024]) {
      const map = gen(seed).map as { width: number; height: number; tiles: string[] }
      const components = connectedComponents(map)
      expect(components).toBeLessThanOrEqual(1) // 0 (landlocked) or 1 connected river
      if (components === 1) sawAnyRiver = true
    }
    expect(sawAnyRiver).toBe(true) // rivers do appear across seeds
  })

  it('is interesting yet playable: has forest, and leaves ample buildable grass', () => {
    // Check across several seeds so the guarantee is structural, not lucky.
    for (const seed of [1, 2, 3, 42, 777, 0x5eed]) {
      const { map } = gen(seed)
      const forests = map.tiles.filter((t) => t === FOREST).length
      const grass = map.tiles.filter((t) => t === GRASS).length
      expect(forests).toBeGreaterThan(0) // the Lumber Camp payoff exists
      expect(grass).toBeGreaterThan(map.tiles.length / 2) // never generates itself unplayable
    }
  })
})
