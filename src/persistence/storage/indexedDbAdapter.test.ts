// IndexedDB persistence integration test: proves a real browser-style reload
// preserves state end-to-end through the *actual* IndexedDbAdapter — not the
// in-memory stand-in used by the other persistence tests.
//
// `fake-indexeddb/auto` installs a spec-compliant, in-process IndexedDB as the
// global `indexedDB`, so createIndexedDbAdapter() exercises its real
// open/get/put/close paths. Because the fake persists the database in-process
// across opens, a *fresh adapter instance* re-opening the same named DB is
// exactly what a page reload does — which is the link the memory adapter can't
// cover. Runs in the default `node` environment (no jsdom needed).
import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { createIndexedDbAdapter, isIndexedDbAvailable } from './indexedDbAdapter'
import { saveGame, loadGame } from '../save'
import { createInitialState, createTickSteps } from '../../systems/sim/pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import { plainGrassTile, staffFully } from '../../test/board'
import { hashValue } from '../../utils/hash'
import type { GameState } from '../../types/state'

const registry = buildRegistry()
const steps = createTickSteps(registry, createSpatialService())

/** A played state: 25 taps → buy → place a camp → 5 production ticks (→ 5 Wood, 1 camp). */
function playedState(): GameState {
  let s = createInitialState(registry, 99)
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
  for (let i = 0; i < 5; i++) s = simulate(s, [], 1, steps).state
  return s
}

describe('IndexedDB persistence (real browser-style reload)', () => {
  it('reports IndexedDB as available when the global is present', () => {
    expect(isIndexedDbAvailable()).toBe(true)
  })

  it('a played game saved to IndexedDB reloads identically through a fresh adapter', async () => {
    const played = playedState()

    // Save through the real adapter: opens the DB, writes, closes.
    await saveGame(createIndexedDbAdapter(), played, 1000)

    // A brand-new adapter instance re-opening the same named DB == a page reload.
    const loaded = await loadGame(createIndexedDbAdapter(), registry, 0)

    expect(loaded).not.toBeNull()
    // Full state fingerprint matches — no data lost across the real round-trip.
    expect(hashValue(loaded!.state)).toBe(hashValue(played))
    expect(loaded!.state.world.city.resources[WOOD].amount).toBe(5)
    expect(loaded!.state.world.city.entities).toHaveLength(1)
  })
})
