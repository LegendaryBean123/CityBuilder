// The technology transaction (M9): prerequisite DAG enforcement, mutually-exclusive fork
// enforcement, the RP spend, and tolerant hydration — the rules that decide whether a node can
// be researched and what happens when it is. Unit tests over the pure functions (no pipeline).

import { describe, it, expect } from 'vitest'
import {
  buildRegistry,
  RESEARCH,
  IMPROVED_TOOLS,
  MECHANIZATION,
  CRAFTSMANSHIP,
  SCIENTIFIC_METHOD,
  ADVANCED_ENGINEERING,
  TOWN,
} from '../../content'
import { createInitialCity } from '../sim/pipeline'
import {
  researchTech,
  techAvailability,
  isTechUnlocked,
  exclusiveSiblingUnlocked,
  emptyResearch,
  hydrateResearch,
} from './tech'
import type { CityState } from '../../types/state'

const registry = buildRegistry()

/**
 * A fresh city with `rp` Research Points (cap raised so tests never clip), chartered as a Town —
 * the era that reveals research (M10). Pinned directly rather than advanced through the gate, so
 * this suite stays about the *tech transaction*; the era gate has its own suite.
 */
function cityWithRP(rp: number): CityState {
  const c = createInitialCity(registry, 1)
  return {
    ...c,
    era: { currentId: TOWN },
    resources: { ...c.resources, [RESEARCH]: { amount: rp, cap: 100_000 } },
  }
}

/** Mark techs unlocked without going through the spend (test scaffolding for prereq setups). */
function withUnlocked(c: CityState, ...ids: string[]): CityState {
  return { ...c, research: { unlocked: [...c.research.unlocked, ...ids] } }
}

const rp = (c: CityState): number => c.resources[RESEARCH]?.amount ?? 0

describe('availability & prerequisite DAG', () => {
  it('a root node is available with enough RP, unaffordable without', () => {
    expect(techAvailability(cityWithRP(100), IMPROVED_TOOLS, registry)).toBe('available')
    expect(techAvailability(cityWithRP(5), IMPROVED_TOOLS, registry)).toBe('unaffordable')
  })

  it('a node with an unmet tech prerequisite is locked (the DAG edge)', () => {
    // Mechanization needs Improved Toolmaking first, even with plenty of RP.
    expect(techAvailability(cityWithRP(100), MECHANIZATION, registry)).toBe('locked')
  })

  it('becomes available once its prerequisite is unlocked', () => {
    const city = withUnlocked(cityWithRP(100), IMPROVED_TOOLS)
    expect(techAvailability(city, MECHANIZATION, registry)).toBe('available')
  })

  it('a multi-prerequisite (cross-branch) node needs ALL prereqs', () => {
    // Advanced Engineering needs Scientific Method AND Improved Toolmaking.
    const onlyOne = withUnlocked(cityWithRP(100), SCIENTIFIC_METHOD)
    expect(techAvailability(onlyOne, ADVANCED_ENGINEERING, registry)).toBe('locked')
    const both = withUnlocked(cityWithRP(100), SCIENTIFIC_METHOD, IMPROVED_TOOLS)
    expect(techAvailability(both, ADVANCED_ENGINEERING, registry)).toBe('available')
  })
})

describe('research transaction', () => {
  it('spends the RP cost and adds the node to the unlocked set', () => {
    const before = cityWithRP(100)
    const { city, ok } = researchTech(before, IMPROVED_TOOLS, registry)
    expect(ok).toBe(true)
    expect(isTechUnlocked(city, IMPROVED_TOOLS)).toBe(true)
    expect(rp(city)).toBe(80) // 100 − 20 cost
  })

  it('is a no-op (unchanged city, ok=false) when the node is not available', () => {
    const before = cityWithRP(5) // can't afford
    const result = researchTech(before, IMPROVED_TOOLS, registry)
    expect(result.ok).toBe(false)
    expect(result.city).toBe(before) // same reference — nothing happened
  })

  it('is a no-op when the prerequisite is unmet (cannot skip DAG edges)', () => {
    const result = researchTech(cityWithRP(100), MECHANIZATION, registry)
    expect(result.ok).toBe(false)
    expect(isTechUnlocked(result.city, MECHANIZATION)).toBe(false)
    expect(rp(result.city)).toBe(100) // no RP spent
  })

  it('an already-unlocked node is not re-researched (idempotent, no double spend)', () => {
    const once = researchTech(cityWithRP(100), IMPROVED_TOOLS, registry).city
    expect(techAvailability(once, IMPROVED_TOOLS, registry)).toBe('unlocked')
    const twice = researchTech(once, IMPROVED_TOOLS, registry)
    expect(twice.ok).toBe(false)
    expect(rp(twice.city)).toBe(rp(once)) // no further spend
  })
})

describe('mutually-exclusive keystone fork', () => {
  it('researching one side permanently excludes the other this run', () => {
    const base = withUnlocked(cityWithRP(200), IMPROVED_TOOLS)
    const afterMech = researchTech(base, MECHANIZATION, registry).city
    expect(isTechUnlocked(afterMech, MECHANIZATION)).toBe(true)
    // The sibling is now excluded — not merely locked.
    expect(exclusiveSiblingUnlocked(afterMech, CRAFTSMANSHIP, registry)).toBe(true)
    expect(techAvailability(afterMech, CRAFTSMANSHIP, registry)).toBe('excluded')
  })

  it('the excluded sibling cannot be researched even with prereqs + RP', () => {
    const base = withUnlocked(cityWithRP(200), IMPROVED_TOOLS)
    const afterMech = researchTech(base, MECHANIZATION, registry).city
    const attempt = researchTech(afterMech, CRAFTSMANSHIP, registry)
    expect(attempt.ok).toBe(false)
    expect(isTechUnlocked(attempt.city, CRAFTSMANSHIP)).toBe(false)
  })

  it('before either is taken, both sides are available (a genuine choice)', () => {
    const base = withUnlocked(cityWithRP(200), IMPROVED_TOOLS)
    expect(techAvailability(base, MECHANIZATION, registry)).toBe('available')
    expect(techAvailability(base, CRAFTSMANSHIP, registry)).toBe('available')
  })
})

describe('hydrateResearch tolerance (§8.3)', () => {
  it('defaults a pre-M9 save (no research) to nothing unlocked', () => {
    expect(hydrateResearch(undefined, registry)).toEqual(emptyResearch())
    expect(hydrateResearch(null, registry)).toEqual(emptyResearch())
    expect(hydrateResearch({ unlocked: 'not-an-array' }, registry)).toEqual(emptyResearch())
  })

  it('keeps valid ids, drops unknown ones, and de-duplicates', () => {
    const revived = hydrateResearch(
      { unlocked: [IMPROVED_TOOLS, 'ghost_tech', IMPROVED_TOOLS, SCIENTIFIC_METHOD] },
      registry,
    )
    expect(revived.unlocked).toEqual([IMPROVED_TOOLS, SCIENTIFIC_METHOD])
  })
})
