// Shipped era content (M10). The registry already proves the ladder is structurally valid; these
// assert the *design* claims the milestone rests on — claims that are easy to break silently with
// a data edit, so they are pinned as executable assertions rather than left as comments:
//   • three eras, in order, starting at the Settlement;
//   • each era's gate is reachable from the era below it (no softlock);
//   • the gate menu genuinely spans playstyles (it is not "all conditions" wearing a menu);
//   • each era reveals real content — a mechanic, not a multiplier;
//   • no era gate references content that era hasn't revealed yet (a chicken-and-egg gate).

import { describe, it, expect } from 'vitest'
import {
  buildRegistry,
  eras,
  SETTLEMENT,
  VILLAGE,
  TOWN,
  SAWMILL,
  WORKSHOP,
  TOWN_HALL,
  RESEARCH_LAB,
  FOUNDRY,
} from './index'
import { makeCity } from '../test/city'
import { unlockedBuildings } from '../systems/unlocks/unlocks'
import type { EraCondition } from '../types/content'

const registry = buildRegistry()

/** Which buildings are purchasable in an era, ignoring resource/count gates. */
function revealedIn(eraId: string): string[] {
  // A city rich enough that only *era* gates can be the reason something is locked.
  const resources = Object.fromEntries(
    registry.allResources().map((r) => [r.id, { amount: 100_000, cap: 1_000_000 }]),
  )
  const city = makeCity({
    resources,
    population: 100,
    entities: Array.from({ length: 20 }, (_, i) => ({
      id: `e${i}`,
      defId: 'house',
      position: { x: i % 10, y: Math.floor(i / 10) },
      workers: 0,
    })),
    era: { currentId: eraId },
  })
  return unlockedBuildings(city, registry).map((d) => d.id)
}

describe('the shipped ladder', () => {
  it('is three eras, ascending, starting at the Settlement', () => {
    expect(registry.allEras().map((e) => e.id)).toEqual([SETTLEMENT, VILLAGE, TOWN])
    expect(registry.getEra(SETTLEMENT).advancement).toBeUndefined()
    expect(eras).toHaveLength(3)
  })

  it('names what changes, so the player can decide before committing', () => {
    for (const era of registry.allEras()) {
      expect(era.name.length).toBeGreaterThan(0)
      expect(era.description.length).toBeGreaterThan(20)
    }
  })
})

describe('each era reveals a mechanic, not a multiplier', () => {
  it('the Village reveals the refining tier', () => {
    const settlement = revealedIn(SETTLEMENT)
    const village = revealedIn(VILLAGE)
    for (const id of [SAWMILL, WORKSHOP, TOWN_HALL]) {
      expect(settlement).not.toContain(id)
      expect(village).toContain(id)
    }
  })

  it('the Town reveals research, and the tech tree opens with it', () => {
    expect(revealedIn(VILLAGE)).not.toContain(RESEARCH_LAB)
    expect(revealedIn(TOWN)).toContain(RESEARCH_LAB)
    // Every root technology (one with no tech prerequisite) is gated on the Town, so the whole
    // tree opens at once rather than leaking a lane early.
    const roots = registry
      .allTech()
      .filter((t) => !(t.requires ?? []).some((r) => r.kind === 'techUnlocked'))
    expect(roots.length).toBeGreaterThan(0)
    for (const root of roots) {
      expect(root.requires).toContainEqual({ kind: 'eraAtLeast', eraId: TOWN })
    }
  })

  it('the Town switches on zoning — signed, two-sided neighbour rules', () => {
    const zoned = registry.allBuildings().filter((b) => (b.neighborBonuses ?? []).length > 0)
    expect(zoned.length).toBeGreaterThanOrEqual(4)
    for (const def of zoned) {
      const rules = def.neighborBonuses!
      // Two-sided (GDD §36): every zoned building both likes and dislikes something. A one-sided
      // rule set would collapse the board into a single blob instead of creating structure.
      expect(rules.some((r) => r.percentPerNeighbor > 0)).toBe(true)
      expect(rules.some((r) => r.percentPerNeighbor < 0)).toBe(true)
      // …and every rule waits for the Town, so the mechanic arrives as one legible event.
      for (const rule of rules) {
        expect(rule.requires).toContainEqual({ kind: 'eraAtLeast', eraId: TOWN })
      }
    }
  })

  it('the Foundry stays behind its technology, which is behind the Town', () => {
    expect(revealedIn(TOWN)).not.toContain(FOUNDRY) // research still required
  })
})

describe('the advancement gates are fair and reachable', () => {
  /** The resources a condition/basket names, so we can check they exist by then. */
  const conditionResource = (c: EraCondition): string | null =>
    c.kind === 'totalProduced' || c.kind === 'totalGathered' ? c.resourceId : null

  it('every gate asks for a *choice*, not a checklist', () => {
    for (const era of registry.allEras()) {
      if (!era.advancement) continue
      const { conditions, requireAnyOf } = era.advancement
      // Strictly fewer required than offered — otherwise "any N of M" is just "all of them",
      // which is exactly the homogenising gate review finding F4 rejected.
      expect(requireAnyOf).toBeLessThan(conditions.length)
      expect(requireAnyOf).toBeGreaterThanOrEqual(1)
      expect(conditions.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('every gate menu spans more than one playstyle lane', () => {
    for (const era of registry.allEras()) {
      if (!era.advancement) continue
      const lanes = new Set(era.advancement.conditions.map((c) => c.kind))
      // At least three distinct kinds of question, so an industrialist, a populist and a
      // spatial optimiser each have a route through.
      expect(lanes.size).toBeGreaterThanOrEqual(3)
    }
  })

  it('never gates on a resource the player cannot make yet (no chicken-and-egg)', () => {
    // Everything a gate names — in the basket or the menu — must be producible by a building
    // revealed at or below the *previous* era.
    const ladder = registry.allEras()
    ladder.forEach((era, index) => {
      if (!era.advancement) return
      const availableEarlier = new Set(revealedIn(ladder[index - 1].id))
      const producible = new Set<string>()
      for (const def of registry.allBuildings()) {
        if (!availableEarlier.has(def.id)) continue
        for (const component of def.components) {
          if (component.kind === 'producer') {
            for (const out of component.outputs) producible.add(out.resourceId)
          }
        }
      }
      const named = [
        ...Object.keys(era.advancement.cost),
        ...era.advancement.conditions.map(conditionResource).filter((r): r is string => r !== null),
      ]
      for (const resourceId of named) {
        expect({ era: era.id, resourceId, producible: producible.has(resourceId) }).toEqual({
          era: era.id,
          resourceId,
          producible: true,
        })
      }
    })
  })
})
