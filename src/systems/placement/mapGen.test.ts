import { describe, it, expect } from 'vitest'
import { generateMap, BOARD_WIDTH, BOARD_HEIGHT } from './mapGen'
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

  it('advances the RNG (so play continues a fresh sequence after generation)', () => {
    const { rng } = gen(1234)
    expect(rng.cursor).toBeGreaterThan(0)
    expect(rng.seed).toBe(createRngState(1234).seed)
  })

  it('produces a well-formed board: right size, all tiles are known terrain', () => {
    const { map } = gen(42)
    expect(map.width).toBe(BOARD_WIDTH)
    expect(map.height).toBe(BOARD_HEIGHT)
    expect(map.tiles).toHaveLength(BOARD_WIDTH * BOARD_HEIGHT)
    expect(map.tiles.every((t) => KNOWN.has(t))).toBe(true)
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
