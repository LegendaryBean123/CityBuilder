// Integration smoke over the *runtime wiring* the City window drives: the real
// dispatch path, the singleton spatial service, the tick pipeline, and the board
// selectors — the seam the dumb components sit on. Verifies the M2 playtest flow
// (buy → place → adjacency changes production → move updates it → undo reverts)
// through the same singletons GameScreen uses, not a hand-built city.

import { describe, it, expect, beforeEach } from 'vitest'
import { dispatchIntent } from './dispatch'
import { registry } from './runtime'
import {
  resourceBreakdown,
  selectEntities,
  selectInventory,
  selectResourceRate,
  selectUndoDepth,
} from './selectors'
import { setGame, useGameStore } from './stores/gameStore'
import { createInitialState } from '../systems/sim/pipeline'
import { LUMBER_CAMP, WOOD } from '../content'
import { PINNED_SEED } from './runtime'
import { plainGrassTile, forestAdjacentGrassTile, staffFully } from '../test/board'

const read = <T>(sel: (s: ReturnType<typeof useGameStore.getState>) => T): T =>
  sel(useGameStore.getState())
const rate = () => read(selectResourceRate(WOOD))

/** Fully staff the sole placed building so its rate reflects base/adjacency, not 0 (M3). */
const staffSole = (): void => {
  const id = read(selectEntities)[0].id
  for (const intent of staffFully(id)) dispatchIntent(intent)
}

beforeEach(() => {
  // Reset the singleton store to a fresh, deterministic world before each test.
  setGame(createInitialState(registry, PINNED_SEED))
})

describe('board wiring (dispatch → runtime spatial → selectors)', () => {
  it('buys to inventory, then placing consumes it onto the board', () => {
    for (let i = 0; i < 25; i++) dispatchIntent({ type: 'tap' })
    dispatchIntent({ type: 'buyBuilding', defId: LUMBER_CAMP })
    expect(read(selectInventory)[LUMBER_CAMP]).toBe(1)
    expect(read(selectEntities)).toHaveLength(0)

    const { x, y } = plainGrassTile(useGameStore.getState().game.world.city.map)
    dispatchIntent({ type: 'placeBuilding', defId: LUMBER_CAMP, x, y })
    expect(read(selectInventory)[LUMBER_CAMP]).toBeUndefined()
    expect(read(selectEntities)).toHaveLength(1)
    staffSole()
    expect(rate()).toBe(1) // base rate on plain grass at full staff, via the modifier stack
  })

  it('forest adjacency visibly raises the production rate selector', () => {
    const map = useGameStore.getState().game.world.city.map
    const forestTile = forestAdjacentGrassTile(map)
    expect(forestTile).not.toBeNull() // the pinned seed generates forests to build beside

    for (let i = 0; i < 25; i++) dispatchIntent({ type: 'tap' })
    dispatchIntent({ type: 'buyBuilding', defId: LUMBER_CAMP })
    dispatchIntent({
      type: 'placeBuilding',
      defId: LUMBER_CAMP,
      x: forestTile!.x,
      y: forestTile!.y,
    })
    staffSole()

    // Rate is boosted by exactly +10% per adjacent forest — traceable, no special case.
    expect(rate()).toBeCloseTo(1 + 0.1 * forestTile!.forests)
    expect(rate()).toBeGreaterThan(1)
  })

  it('moving a placed building updates its production, and undo reverts it', () => {
    const map = useGameStore.getState().game.world.city.map
    const plain = plainGrassTile(map)
    const forest = forestAdjacentGrassTile(map)!

    for (let i = 0; i < 25; i++) dispatchIntent({ type: 'tap' })
    dispatchIntent({ type: 'buyBuilding', defId: LUMBER_CAMP })
    dispatchIntent({ type: 'placeBuilding', defId: LUMBER_CAMP, x: plain.x, y: plain.y })
    staffSole()
    expect(rate()).toBe(1)

    const entityId = read(selectEntities)[0].id
    dispatchIntent({ type: 'moveBuilding', entityId, x: forest.x, y: forest.y })
    expect(rate()).toBeGreaterThan(1) // now next to forest

    dispatchIntent({ type: 'undoSpatial' })
    expect(rate()).toBe(1) // back on plain grass
    expect(read(selectUndoDepth)).toBe(1) // the place op remains undoable
  })

  it('resourceBreakdown explains a rate as building contributions minus consumption', () => {
    const map = useGameStore.getState().game.world.city.map
    const plain = plainGrassTile(map)
    for (let i = 0; i < 25; i++) dispatchIntent({ type: 'tap' })
    dispatchIntent({ type: 'buyBuilding', defId: LUMBER_CAMP })
    dispatchIntent({ type: 'placeBuilding', defId: LUMBER_CAMP, x: plain.x, y: plain.y })
    staffSole()

    const city = useGameStore.getState().game.world.city
    const wood = resourceBreakdown(city, WOOD)
    // One camp on plain grass at full staff contributes exactly its base rate, and
    // the breakdown's net equals the HUD's rate selector (same modifier path).
    expect(wood.contributions).toHaveLength(1)
    expect(wood.contributions[0].amount).toBe(1)
    expect(wood.produced).toBe(1)
    expect(wood.consumed).toBe(0) // Wood is not consumed
    expect(wood.net).toBe(rate())

    // Food nets negative here (citizens eat, no Farm) — consumption is surfaced.
    const food = resourceBreakdown(city, 'food')
    expect(food.produced).toBe(0)
    expect(food.consumed).toBeGreaterThan(0)
    expect(food.net).toBeLessThan(0)
  })
})
