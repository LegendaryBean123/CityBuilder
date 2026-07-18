import { describe, it, expect } from 'vitest'
import { loadAndReplay } from './session'
import { loadGame, saveGame } from './save'
import { createInitialState, createTickSteps } from '../systems/sim/pipeline'
import { simulate } from '../engine/simulate'
import { createSpatialService } from '../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../content'
import { createMemoryAdapter } from './storage/memoryAdapter'
import { plainGrassTile, staffFully } from '../test/board'
import { OFFLINE_CAP_SECONDS } from './offline'
import { hashValue } from '../utils/hash'
import type { GameState } from '../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

/** A state with one placed, fully-staffed Lumber Camp (1 Wood/s), 0 wood. */
function stateWithOneCamp(): GameState {
  let s = createInitialState(registry, 1)
  s = simulate(
    s,
    Array.from({ length: 25 }, () => ({ type: 'tap' as const })),
    0,
    steps,
  ).state
  s = simulate(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }], 0, steps).state
  const { x, y } = plainGrassTile(s.world.city.map)
  s = simulate(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x, y }], 0, steps).state
  s = simulate(s, staffFully(s.world.city.entities[0].id), 0, steps).state
  return s
}

describe('loadAndReplay — offline catch-up + commit (§8.6)', () => {
  it('replays the elapsed span and returns the caught-up state', async () => {
    const adapter = createMemoryAdapter()
    await saveGame(adapter, stateWithOneCamp(), 1_000) // saved at t=1s

    const loaded = await loadAndReplay(adapter, registry, 0, steps, 11_000) // now t=11s → 10 ticks
    expect(loaded).not.toBeNull()
    expect(loaded!.summary.ticks).toBe(10)
    expect(loaded!.state.world.city.resources[WOOD].amount).toBe(10)
  })

  it('commits the replay so a second load replays nothing (no duplicate replay / exploit)', async () => {
    const adapter = createMemoryAdapter()
    await saveGame(adapter, stateWithOneCamp(), 1_000)

    // First return after 10s away → 10 ticks of wood.
    const first = await loadAndReplay(adapter, registry, 0, steps, 11_000)
    expect(first!.summary.ticks).toBe(10)
    expect(first!.state.world.city.resources[WOOD].amount).toBe(10)

    // Immediately "reopen" at the same instant: the committed savedAt is now 11s, so
    // elapsed is ~0 — the same span is NOT replayed again.
    const second = await loadAndReplay(adapter, registry, 0, steps, 11_000)
    expect(second!.summary.ticks).toBe(0)
    expect(second!.state.world.city.resources[WOOD].amount).toBe(10) // unchanged, not 20
  })

  it('enforces the 4h cap on very long absences', async () => {
    const adapter = createMemoryAdapter()
    await saveGame(adapter, stateWithOneCamp(), 0)

    const elapsedMs = (OFFLINE_CAP_SECONDS + 3_600) * 1000 // 5h away
    const loaded = await loadAndReplay(adapter, registry, 0, steps, elapsedMs)
    expect(loaded!.summary.ticks).toBe(OFFLINE_CAP_SECONDS)
    expect(loaded!.summary.capped).toBe(true)
  })

  it('returns null when there is no save (caller keeps its fresh state)', async () => {
    expect(await loadAndReplay(createMemoryAdapter(), registry, 0, steps, 5_000)).toBeNull()
  })

  it('recovers from backup on a corrupt main AND preserves the good backup on commit', async () => {
    const adapter = createMemoryAdapter()
    const good = stateWithOneCamp()
    await saveGame(adapter, good, 1_000) // main = good
    await saveGame(adapter, createInitialState(registry, 1), 2_000) // main = fresh, backup = good
    await adapter.write('save', '{ truncated json') // corrupt the main slot

    // Recover from backup, replay 0 extra ticks (now == backup's savedAt), commit.
    const loaded = await loadAndReplay(adapter, registry, 0, steps, 1_000)
    expect(loaded).not.toBeNull()
    // The committed main must be re-loadable (the recovery didn't lose the camp)…
    const reloaded = await loadGame(adapter, registry, 0)
    expect(reloaded!.state.world.city.entities).toHaveLength(1)
    // …and the good backup must NOT have been clobbered by the corrupt main.
    const backup = await adapter.read('save.backup')
    expect(backup).not.toBeNull()
    expect(hashValue(loadGameFromRaw(backup!))).toBe(hashValue(good))
  })
})

/** Deserialize a raw backup slot for the last assertion above. */
function loadGameFromRaw(raw: string): GameState {
  // Reuse the same registry/seed the suite uses; the backup is a full, valid save.
  return JSON.parse(raw).state as GameState
}
