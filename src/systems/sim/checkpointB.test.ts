// CHECKPOINT B — the mid-project performance audit, as an executable assertion.
//
// Checkpoint A's `stress.test.ts` proved the *M4* read paths stayed cheap on a maxed board. This
// is the Phase-4 equivalent, and the difference is the point: the city here carries everything
// the depth phase added — multi-step production chains, researched technologies, a late era with
// zoning rules live, statistics accruing every tick, and events flowing through the bus — because
// the question Checkpoint B asks is not "is the tick fast?" but "did four milestones of depth
// quietly make it expensive?".
//
// The three properties measured, each of which a regression would break silently:
//   1. the memoised read paths stay O(1) across a tick — five modifier sources now feed them, so
//      a lost memo is five times worse than it was at Checkpoint A;
//   2. an era advance *invalidates* those memos — the failure mode of adding `era` to the cache
//      key wrongly is a board that visibly ignores its own new rules;
//   3. a full tick over a representative mid-sized city stays comfortably inside its 1 s budget.

import { describe, it, expect } from 'vitest'
import { createInitialState, createTickSteps, runTick } from './pipeline'
import { simulate } from '../../engine/simulate'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { productionRates, inputRates } from '../production/production'
import { netProductionRates } from '../economy/rates'
import { nextHint } from '../advisor/advisor'
import { eraProgressView } from '../eras'
import { workforceCapacity } from '../citizens/citizens'
import { zoningModifiers } from '../placement/zoning'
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
  IMPROVED_TOOLS,
  SCIENTIFIC_METHOD,
  VILLAGE,
  TOWN,
} from '../../content'
import type { EntityState, GameState } from '../../types/state'
import type { Intent } from '../../types/intents'

const registry = buildRegistry()
const spatial = createSpatialService()
const steps = createTickSteps(registry, spatial)

/**
 * A representative mid-sized Phase-4 city: a 12×12 board packed with a realistic *mix* — raw
 * extractors, both refining tiers, research, service auras, and housing — in the Town era with
 * technologies researched, so every modifier source (adjacency, market, zoning, staffing, tech)
 * is live on every producer. This is deliberately not the densest legal board (that is
 * `stress.test.ts`'s job) but the shape a real mid-game save has.
 */
function midSizedCity(): GameState {
  const size = 12
  const base = createInitialState(registry, 4242)
  const tiles = new Array<string>(size * size).fill(GRASS)

  // A repeating pattern that guarantees plenty of *mixed* neighbourhoods — the worst case for
  // zoning, since every industrial building must score its surroundings.
  const cycle = [LUMBER_CAMP, SAWMILL, HOUSE, QUARRY, WORKSHOP, MARKET, RESEARCH_LAB, HOUSE]
  const entities: EntityState[] = []
  let id = 1
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const defId = cycle[(y * size + x) % cycle.length]
      entities.push({
        id: `e${id++}`,
        defId,
        position: { x, y },
        workers: workforceCapacity(registry.findBuilding(defId)),
      })
    }
  }

  const resources = Object.fromEntries(
    [WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH].map((r) => [
      r,
      { amount: 500_000, cap: 1_000_000 },
    ]),
  )

  return {
    ...base,
    world: {
      ...base.world,
      city: {
        ...base.world.city,
        map: { width: size, height: size, tiles },
        entities,
        resources,
        population: 100_000,
        era: { currentId: TOWN },
        research: { unlocked: [IMPROVED_TOOLS, SCIENTIFIC_METHOD] },
      },
    },
  }
}

describe('Checkpoint B — the depth phase did not make the tick expensive', () => {
  it('builds the representative city: 144 buildings, chains, tech, Town-era zoning live', () => {
    const s = midSizedCity()
    const { city } = s.world
    expect(city.entities).toHaveLength(144)
    expect(city.research.unlocked).toHaveLength(2)
    expect(city.era.currentId).toBe(TOWN)
    // Zoning is genuinely engaged — not a rule set that happens to match nothing.
    const zoned = city.entities.filter(
      (e) => zoningModifiers(e, city, registry, spatial).length > 0,
    )
    expect(zoned.length).toBeGreaterThan(20)
  })

  it('keeps the read paths memoised across a production tick (all five sources)', () => {
    const s = midSizedCity()
    const { city } = s.world

    // Warm, then a real tick: production changes only `resources`, so the (map, entities,
    // research, era) memo key is untouched and every read path must be a cache hit.
    const rates = productionRates(city, registry, spatial)
    const inputs = inputRates(city, registry, spatial)
    const ticked = runTick(s, [], 1, steps).state.world.city

    expect(ticked.entities).toBe(city.entities) // structural sharing held (D2)
    expect(productionRates(ticked, registry, spatial)).toBe(rates)
    expect(inputRates(ticked, registry, spatial)).toBe(inputs)
  })

  it('invalidates those memos on an era advance — new rules must reach the board', () => {
    const s = midSizedCity()
    const villageCity = { ...s.world.city, era: { currentId: VILLAGE } }
    const beforeRates = productionRates(villageCity, registry, spatial)

    // Same entities array, same map — only the era object differs. A memo keyed without `era`
    // would return the stale rates here, and the player would watch zoning silently do nothing.
    const townCity = { ...villageCity, era: { currentId: TOWN } }
    const afterRates = productionRates(townCity, registry, spatial)

    expect(afterRates).not.toBe(beforeRates)
    expect(afterRates[PLANKS]).not.toBeCloseTo(beforeRates[PLANKS], 6)
  })

  it('a full tick over the mid-sized city stays far inside the 1 s budget', () => {
    let s = midSizedCity()
    const TICKS = 200

    const started = performance.now()
    for (let i = 0; i < TICKS; i++) s = runTick(s, [], 1, steps).state
    const perTickMs = (performance.now() - started) / TICKS

    // The sim runs at 1 tick/sec, so the budget is 1000 ms. A 5 ms ceiling leaves a 200×
    // margin — generous enough not to be flaky on a slow CI box, tight enough that a genuine
    // regression (a lost memo, an O(N²) scan) blows straight through it.
    expect(perTickMs).toBeLessThan(5)
  })

  it('the derived UI reads stay cheap too — they run on every store update', () => {
    const s = midSizedCity()
    const { city } = s.world
    const ITERATIONS = 500

    const started = performance.now()
    for (let i = 0; i < ITERATIONS; i++) {
      netProductionRates(city, registry, spatial) // HUD rate arrows
      nextHint(city, registry, spatial) // the advisor line
      eraProgressView(city, registry) // the era panel's checklist
    }
    const perReadMs = (performance.now() - started) / ITERATIONS

    // These three run together on *every* store update (i.e. every tick), so they share the
    // same budget as the tick itself. Memoised, they should be far under a millisecond.
    expect(perReadMs).toBeLessThan(2)
  })

  it('the era gate is O(conditions), not a scan of the world', () => {
    // A gate that walked entities or re-derived rates would scale with city size; it reads a
    // handful of pre-folded aggregate fields, so it must be flat.
    const s = midSizedCity()
    const started = performance.now()
    for (let i = 0; i < 10_000; i++) eraProgressView(s.world.city, registry)
    expect((performance.now() - started) / 10_000).toBeLessThan(0.5)
  })
})

describe('Checkpoint B — depth stayed deterministic', () => {
  it('a mid-sized multi-era city with chains, tech and zoning replays identically', () => {
    const run = (): GameState => {
      let s = midSizedCity()
      const intents: Intent[] = [{ type: 'tap' }]
      for (let i = 0; i < 50; i++) s = simulate(s, i === 10 ? intents : [], 1, steps).state
      return s
    }
    // Two independent runs of the same scripted sequence must agree exactly — the R7 guarantee,
    // re-asserted with every Phase-4 system engaged at once.
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()))
  })
})
