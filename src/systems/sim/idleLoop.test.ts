// The M1 acceptance test: the complete idle spine end-to-end, exactly as the
// exit criteria state it — gather manually, buy a producer, advance ticks,
// watch Wood increase automatically, "reload" (save → load), and confirm
// progress persists and the game keeps producing.

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { saveGame, loadGame } from '../../persistence/save'
import { createMemoryAdapter } from '../../persistence/storage/memoryAdapter'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import { plainGrassTile } from '../../test/board'
import type { GameState } from '../../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

const woodOf = (s: GameState): number => s.world.city.resources[WOOD].amount
const campsOf = (s: GameState): number => s.world.city.entities.length

describe('idle spine: tap → buy → place → passive income → reload → continue', () => {
  it('produces passive Wood that survives a reload and keeps going', async () => {
    const adapter = createMemoryAdapter()

    // 1. Gather manually until we can afford the producer.
    let s = createInitialState(registry, 2024)
    s = simulate(
      s,
      Array.from({ length: 25 }, () => ({ type: 'tap' as const })),
      0,
      steps,
    ).state
    expect(woodOf(s)).toBe(25)

    // 2. Buy the producer (→ inventory) and place it on plain grass (→ base rate).
    s = simulate(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }], 0, steps).state
    const { x, y } = plainGrassTile(s.world.city.map)
    s = simulate(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x, y }], 0, steps).state
    expect(campsOf(s)).toBe(1)
    expect(woodOf(s)).toBe(0)

    // 3. Staff it fully (M3: 0 workers → 0 output; the loop now needs labour). The
    //    camp's workforce cap is 2, and the city starts with founder citizens.
    const entityId = s.world.city.entities[0].id
    s = simulate(
      s,
      [
        { type: 'assignWorker', entityId },
        { type: 'assignWorker', entityId },
      ],
      0,
      steps,
    ).state
    expect(s.world.city.entities[0].workers).toBe(2)

    // 4. Advance ticks → Wood increases automatically (passive income at full staff).
    for (let i = 0; i < 10; i++) s = simulate(s, [], 1, steps).state
    expect(woodOf(s)).toBe(10)

    // 4. Save, then "reload" from storage (fresh load path).
    await saveGame(adapter, s, Date.parse('2026-07-10T00:00:00Z'))
    const loaded = await loadGame(adapter, registry, 2024)
    expect(loaded).not.toBeNull()

    // 5. Progress persisted — same Wood, same producer.
    let resumed = loaded!.state
    expect(woodOf(resumed)).toBe(10)
    expect(campsOf(resumed)).toBe(1)

    // 6. Continue playing — it keeps producing from where it left off.
    for (let i = 0; i < 5; i++) resumed = simulate(resumed, [], 1, steps).state
    expect(woodOf(resumed)).toBe(15)
  })
})
