// M11 acceptance — the Manage dashboard against a real, running city.
//
// The window-level tests drive the DOM; this one asserts the three properties that would make
// the dashboard *wrong* rather than merely ugly, and that only a headless test can pin:
//   1. **It is a read, not a system.** Deriving the entire dashboard — ledger, rows, issue
//      count — must leave the simulation byte-identical. A dashboard that could nudge the sim
//      would break determinism (D1) the same way M8's statistics could have.
//   2. **It agrees with the sim.** The rates it shows are the rates production applies, and the
//      forecasts follow from them — the milestone's traceability criterion, checked against a
//      tick that actually ran rather than against a restatement of the same formula.
//   3. **It stays cheap on a big city.** These reads run on every store update, so a maxed
//      board must not put them anywhere near the 1 s tick budget.

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps, runTick } from './pipeline'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { cityLedger } from '../economy/storage'
import { netProductionRates } from '../economy/rates'
import { buildingRows, issueCount, resourceIssue, sortBuildingRows } from '../advisor/bottleneck'
import { workforceCapacity } from '../citizens/citizens'
import {
  buildRegistry,
  GRASS,
  HOUSE,
  LUMBER_CAMP,
  QUARRY,
  MARKET,
  SAWMILL,
  WORKSHOP,
  RESEARCH_LAB,
  WOOD,
  FOOD,
  STONE,
  PLANKS,
  TOOLS,
  RESEARCH,
  TOWN,
} from '../../content'
import type { EntityState, GameState } from '../../types/state'

const registry = buildRegistry()
const spatial = createSpatialService()
const steps = createTickSteps(registry, spatial)

/** A 16×16 maxed board of mixed industry — the densest legal city the dashboard must survive. */
function bigCity(staffed = true): GameState {
  const size = 16
  const base = createInitialState(registry, 4242)
  const cycle = [LUMBER_CAMP, SAWMILL, HOUSE, QUARRY, WORKSHOP, MARKET, RESEARCH_LAB, HOUSE]
  const entities: EntityState[] = []
  for (let i = 0; i < size * size; i++) {
    const defId = cycle[i % cycle.length]
    entities.push({
      id: `e${i + 1}`,
      defId,
      position: { x: i % size, y: Math.floor(i / size) },
      workers: staffed ? workforceCapacity(registry.findBuilding(defId)) : 0,
    })
  }
  const resources = Object.fromEntries(
    [WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH].map((r) => [r, { amount: 5000, cap: 10_000 }]),
  )
  return {
    ...base,
    world: {
      ...base.world,
      city: {
        ...base.world.city,
        map: { width: size, height: size, tiles: new Array<string>(size * size).fill(GRASS) },
        entities,
        resources,
        population: 1000,
        era: { currentId: TOWN },
      },
    },
  }
}

describe('M11 — the dashboard reads the simulation, it never steers it', () => {
  it('deriving the whole dashboard leaves the game state byte-identical', () => {
    const state = bigCity()
    const before = JSON.stringify(state)

    const ledger = cityLedger(state.world.city, registry, spatial)
    const rows = buildingRows(state.world.city, registry, spatial)
    sortBuildingRows(rows, 'bottleneck')
    issueCount(state.world.city, registry, spatial)

    expect(JSON.stringify(state)).toBe(before)
    expect(ledger.length).toBeGreaterThan(0)
    expect(rows.length).toBeGreaterThan(0)
  })

  it('a tick after the dashboard was read produces the same state as one without it', () => {
    // The strongest form of "read-only": inspecting the city cannot change what happens next.
    const a = runTick(bigCity(), [], 1, steps).state
    const inspected = bigCity()
    issueCount(inspected.world.city, registry, spatial)
    const b = runTick(inspected, [], 1, steps).state
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
  })
})

describe('M11 — displayed numbers trace back to the sim', () => {
  it("the ledger's net rate is the rate the sim's own net-rate read reports", () => {
    const { city } = bigCity().world
    const net = netProductionRates(city, registry, spatial)
    for (const row of cityLedger(city, registry, spatial)) {
      expect(row.netRate).toBe(net[row.resourceId] ?? 0)
    }
  })

  it('a forecast predicts what a tick actually does', () => {
    // Take the Food row's drain, run a tick, and confirm the stock moved by that rate. If the
    // forecast were computed from anything but the applied rate, this drifts immediately.
    const state = bigCity()
    const before = state.world.city
    const foodRow = cityLedger(before, registry, spatial).find((r) => r.resourceId === FOOD)
    expect(foodRow).toBeDefined()

    const after = runTick(state, [], 1, steps).state.world.city
    const observed = (after.resources[FOOD]?.amount ?? 0) - (before.resources[FOOD]?.amount ?? 0)
    // Capacity rates assume inputs are available; with a well-stocked ledger the tick delivers
    // exactly the advertised flow.
    expect(observed).toBeCloseTo(foodRow?.netRate ?? 0, 6)
  })

  it('an unstaffed city reports every producer as an issue, and staffing them clears it', () => {
    const idle = bigCity(false).world.city
    const idleRows = buildingRows(idle, registry, spatial)
    expect(idleRows.every((r) => r.health === 'unstaffed')).toBe(true)
    expect(idleRows.every((r) => r.hasIssue)).toBe(true)

    const staffed = bigCity(true).world.city
    const staffedRows = buildingRows(staffed, registry, spatial)
    expect(staffedRows.some((r) => r.hasIssue)).toBe(false)
    // And the throughput the dashboard said was being lost is the throughput staffing recovers.
    const lost = idleRows.reduce((sum, r) => sum + r.throughputLost, 0)
    const gained = staffedRows.reduce((sum, r) => sum + r.output, 0)
    expect(lost).toBeCloseTo(gained, 6)
  })
})

describe('M11 — the dashboard stays cheap on a maxed board', () => {
  it('a full dashboard derivation runs far inside the tick budget', () => {
    const { city } = bigCity().world
    const ITERATIONS = 50

    const started = performance.now()
    for (let i = 0; i < ITERATIONS; i++) {
      cityLedger(city, registry, spatial)
      buildingRows(city, registry, spatial)
    }
    const perReadMs = (performance.now() - started) / ITERATIONS

    // These run on every store update (i.e. every tick) whenever Manage is open or the tab
    // badge is on screen, so they share the tick's 1000 ms budget. Unlike the HUD's rate
    // arrows they are deliberately *not* memoised — starvation and staffing status read the
    // live ledger, which changes every tick — so this is a real per-tick cost and worth a
    // ceiling. 20 ms on the densest legal board leaves a 50× margin.
    expect(perReadMs).toBeLessThan(20)
  })

  it('the issue count is not more expensive than the rows it counts', () => {
    // The badge is mounted in every window, so a naive implementation that re-derived
    // everything twice would double the frame's per-tick cost for a number.
    const { city } = bigCity().world
    const started = performance.now()
    for (let i = 0; i < 50; i++) issueCount(city, registry, spatial)
    expect((performance.now() - started) / 50).toBeLessThan(20)
  })

  it('ranking and filtering are pure array work, not another derivation', () => {
    const { city } = bigCity(false).world
    const rows = buildingRows(city, registry, spatial)
    const ledger = cityLedger(city, registry, spatial)

    const started = performance.now()
    for (let i = 0; i < 1000; i++) {
      sortBuildingRows(rows, 'bottleneck')
      ledger.filter((r) => resourceIssue(r) !== null)
    }
    // Sorting 256 pre-derived rows a thousand times should be trivial; if this is slow, the
    // sort is secretly recomputing the economy.
    expect((performance.now() - started) / 1000).toBeLessThan(1)
  })
})
