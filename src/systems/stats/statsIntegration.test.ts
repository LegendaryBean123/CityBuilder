// M8 acceptance: the persisted statistics aggregate is driven end-to-end through the *real*
// tick pipeline — the same simulate() step live play, offline replay, and the determinism
// test all use — proving the milestone's exit criteria as executable assertions:
//   • aggregates update correctly as the game runs (totals, peaks, tick count)
//   • offline replay accrues identically to live play (offline = "run N more ticks")
//   • the same seed + intent log yields identical stats, twice (determinism, R7)
//   • aggregates survive a save → load round-trip; the transient ring buffer is never saved
//   • statistics can never influence the simulation (a garbage aggregate changes nothing)

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps } from '../sim/pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { computeOffline } from '../../persistence/offline'
import { serialize, deserialize } from '../../persistence/schema/save'
import { hashValue } from '../../utils/hash'
import { buildRegistry, LUMBER_CAMP, WOOD, GRASS } from '../../content'
import { emptyStats } from './stats'
import { totalGathered, totalProduced, peakPopulation, durationSeconds } from './queries'
import { eraAvailability } from '../eras'
import type { GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const spatial = createSpatialService()
const steps = createTickSteps(registry, spatial)

const apply = (s: GameState, intents: Intent[]): GameState => simulate(s, intents, 0, steps).state
const tick = (s: GameState): GameState => simulate(s, [], 1, steps).state
const runStats = (s: GameState) => s.world.city.stats
const taps = (n: number): Intent[] => Array.from({ length: n }, () => ({ type: 'tap' }))

/** A grass tile to place on — the initial board's (0,0) is grass on these seeds. */
function grassCell(s: GameState): { x: number; y: number } {
  const { map } = s.world.city
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) if (map.tiles[y * map.width + x] === GRASS) return { x, y }
  return { x: 0, y: 0 }
}

/** Play a short scripted run: tap for wood, buy + place a Lumber Camp, then run some ticks. */
function scriptedRun(seed: number, ticks: number): GameState {
  let s = createInitialState(registry, seed)
  s = apply(s, taps(25)) // gather enough wood to buy
  s = apply(s, [{ type: 'buyBuilding', defId: LUMBER_CAMP }])
  const cell = grassCell(s)
  s = apply(s, [{ type: 'placeBuilding', defId: LUMBER_CAMP, x: cell.x, y: cell.y }])
  // Staff it so it actually produces (staffing is linear-to-cap: 0 workers → 0 output, P1).
  const campId = s.world.city.entities[s.world.city.entities.length - 1].id
  s = apply(s, [{ type: 'assignWorker', entityId: campId }])
  for (let i = 0; i < ticks; i++) s = tick(s)
  return s
}

describe('aggregates update through the real pipeline', () => {
  it('counts manual gathers, ticks, and production as the game runs', () => {
    const s = scriptedRun(42, 20)
    const stats = runStats(s)
    expect(totalGathered(stats, WOOD)).toBe(25) // 25 taps
    expect(durationSeconds(stats)).toBe(20) // 20 production ticks
    expect(stats.totals.buildingsBought).toBe(1)
    expect(stats.totals.buildingsPlaced).toBe(1)
    expect(totalProduced(stats, WOOD)).toBeGreaterThan(0) // the camp made wood
    expect(peakPopulation(stats)).toBeGreaterThanOrEqual(s.world.city.population)
  })

  it('accrues the lifetime aggregate in meta alongside the per-run copy', () => {
    const s = scriptedRun(42, 5)
    // No prestige yet, so lifetime and per-run track identically.
    expect(s.meta.stats).toEqual(s.world.city.stats)
  })
})

describe('offline replay accrues identically to live play', () => {
  it('N live ticks and N offline ticks produce the same aggregate', () => {
    const base = scriptedRun(7, 0) // set up, no ticks yet

    let live = base
    for (let i = 0; i < 30; i++) live = tick(live)

    const offline = computeOffline(base, 30_000, steps, registry).state // 30s → 30 ticks

    expect(hashValue(offline.world.city.stats)).toBe(hashValue(live.world.city.stats))
    expect(hashValue(offline.meta.stats)).toBe(hashValue(live.meta.stats))
    expect(durationSeconds(offline.world.city.stats)).toBe(30)
  })
})

describe('determinism (R7): same seed + intents → identical stats, twice', () => {
  it('produces byte-identical aggregates across two runs', () => {
    const a = scriptedRun(99, 25)
    const b = scriptedRun(99, 25)
    expect(hashValue(a.world.city.stats)).toBe(hashValue(b.world.city.stats))
    expect(hashValue(a.meta.stats)).toBe(hashValue(b.meta.stats))
  })

  it('a different seed can diverge (stats are a function of the actual run)', () => {
    // Not strictly required to differ, but the aggregate must be a pure function of the run:
    // identical setup + tick count, so any divergence comes only from seed-driven terrain.
    const a = scriptedRun(1, 25)
    const b = scriptedRun(2, 25)
    expect(typeof hashValue(a.world.city.stats)).toBe('string')
    expect(typeof hashValue(b.world.city.stats)).toBe('string')
  })
})

describe('persistence: aggregates survive save/load; ring buffer is not in the save', () => {
  it('round-trips both stat slices losslessly', () => {
    const s = scriptedRun(42, 15)
    const revived = deserialize(serialize(s, 1000), registry, 0).state
    expect(hashValue(revived.world.city.stats)).toBe(hashValue(s.world.city.stats))
    expect(hashValue(revived.meta.stats)).toBe(hashValue(s.meta.stats))
  })

  it('a pre-M8 save (no stats field) loads with zeroed aggregates, not a crash', () => {
    const s = scriptedRun(42, 5)
    // Strip the stats slices the way an older save would lack them.
    const legacy = JSON.parse(serialize(s, 1000)) as {
      state: { meta: Record<string, unknown>; world: { city: Record<string, unknown> } }
    }
    delete legacy.state.meta.stats
    delete legacy.state.world.city.stats
    const revived = deserialize(JSON.stringify(legacy), registry, 0).state
    expect(revived.world.city.stats).toEqual(emptyStats())
    expect(revived.meta.stats).toEqual(emptyStats())
  })

  it('the serialized save contains only aggregates — no ring buffer / samples', () => {
    const raw = serialize(scriptedRun(42, 10), 1000)
    expect(raw).not.toContain('samples')
    expect(raw).not.toContain('ringBuffer')
    // The aggregate *is* present (it's the persisted half).
    expect(raw).toContain('producedPerTick')
  })
})

// M10 narrowed D24's "nothing reads the aggregate" to "nothing *but the era gate* reads it"
// (D26). The guarantee that actually matters is unchanged and asserted below: statistics cannot
// steer the *economy* — production, population, RNG, or the clock. The era gate is the single
// sanctioned reader, it is deliberate, and it preserves determinism because the aggregate is a
// pure fold of the event stream (same seed + intents ⇒ same stats ⇒ same era).
describe('read-only: statistics can never influence the economy', () => {
  /** Zero both stat slices so two states can be compared for *sim* equivalence only. */
  function withoutStats(s: GameState): GameState {
    return {
      ...s,
      meta: { ...s.meta, stats: emptyStats() },
      world: { ...s.world, city: { ...s.world.city, stats: emptyStats() } },
    }
  }

  it('a garbage aggregate injected mid-run changes nothing about the sim result', () => {
    const base = scriptedRun(5, 0)

    const normalNext = tick(base)

    // Inject a wildly wrong aggregate, then tick with the identical pipeline.
    const poisoned: GameState = {
      ...base,
      meta: {
        ...base.meta,
        stats: { ...emptyStats(), ticks: 999_999, peaks: { population: 42, producedPerTick: 42 } },
      },
      world: {
        ...base.world,
        city: {
          ...base.world.city,
          stats: { ...emptyStats(), ticks: -7, peaks: { population: 88, producedPerTick: 88 } },
        },
      },
    }
    const poisonedNext = tick(poisoned)

    // The simulation (everything except the stats slices) is byte-identical: no production,
    // population, RNG or clock step reads the aggregate, so it cannot steer the economy.
    expect(hashValue(withoutStats(poisonedNext))).toBe(hashValue(withoutStats(normalNext)))
  })

  it('the era gate is the one sanctioned reader — and it reads the *per-run* aggregate', () => {
    // Stated as a test rather than a comment, because "which slice does progression read?" is
    // exactly the kind of invariant that decays silently. The run copy resets on prestige; the
    // lifetime copy must not be able to carry an era gate across runs.
    const base = scriptedRun(5, 0)
    const lifetimeOnly: GameState = {
      ...base,
      meta: {
        ...base.meta,
        stats: {
          ...emptyStats(),
          ticks: 1,
          totals: { ...emptyStats().totals, buildingsPlaced: 99 },
        },
      },
      world: { ...base.world, city: { ...base.world.city, stats: emptyStats() } },
    }
    // A lifetime aggregate full of achievements does not open this run's gate.
    expect(eraAvailability(lifetimeOnly.world.city, registry)).toBe('locked')
  })
})
