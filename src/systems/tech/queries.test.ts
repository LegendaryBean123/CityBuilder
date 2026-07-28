// The tech query API (M9): the read layer the UI and M10's era gate depend on. These assert the
// view models carry the right status/prereqs and that the tech-depth queries count correctly.

import { describe, it, expect } from 'vitest'
import {
  buildRegistry,
  RESEARCH,
  IMPROVED_TOOLS,
  MECHANIZATION,
  SCIENTIFIC_METHOD,
  TOWN,
} from '../../content'
import { createInitialCity } from '../sim/pipeline'
import { techTreeView, unlockedTechIds, techDepth, techDepthInBranch } from './queries'
import type { CityState } from '../../types/state'

const registry = buildRegistry()

/** A city in the Town — the era that reveals research (M10) — with `rp` banked. */
function city(rp: number, unlocked: string[] = []): CityState {
  const c = createInitialCity(registry, 1)
  return {
    ...c,
    era: { currentId: TOWN },
    resources: { ...c.resources, [RESEARCH]: { amount: rp, cap: 100_000 } },
    research: { unlocked },
  }
}

describe('techTreeView', () => {
  it('returns a view model for every node with computed status', () => {
    const view = techTreeView(city(100), registry)
    expect(view.length).toBe(registry.allTech().length)
    const improved = view.find((n) => n.id === IMPROVED_TOOLS)!
    expect(improved.availability).toBe('available') // root, affordable
    expect(improved.cost).toEqual({ [RESEARCH]: 20 })
  })

  it('exposes prereq tech ids (the DAG edges) and unmet-requirement text', () => {
    const view = techTreeView(city(100), registry)
    const mech = view.find((n) => n.id === MECHANIZATION)!
    expect(mech.prereqTechIds).toEqual([IMPROVED_TOOLS])
    expect(mech.availability).toBe('locked')
    expect(mech.unmetRequirements).toEqual(['Research Improved Toolmaking'])
  })

  it('marks the fork with its exclusive group', () => {
    const view = techTreeView(city(100), registry)
    const mech = view.find((n) => n.id === MECHANIZATION)!
    expect(mech.exclusiveGroup).toBeDefined()
  })
})

describe('tech-depth queries (M10 seam)', () => {
  it('techDepth counts unlocked nodes', () => {
    expect(techDepth(city(0, []))).toBe(0)
    expect(techDepth(city(0, [IMPROVED_TOOLS, SCIENTIFIC_METHOD]))).toBe(2)
  })

  it('unlockedTechIds returns the set', () => {
    expect(unlockedTechIds(city(0, [IMPROVED_TOOLS]))).toEqual([IMPROVED_TOOLS])
  })

  it('techDepthInBranch counts within a branch', () => {
    const c = city(0, [IMPROVED_TOOLS, SCIENTIFIC_METHOD])
    expect(techDepthInBranch(c, 'industry', registry)).toBe(1) // improved_tools
    expect(techDepthInBranch(c, 'science', registry)).toBe(1) // scientific_method
    expect(techDepthInBranch(c, 'nope', registry)).toBe(0)
  })
})
