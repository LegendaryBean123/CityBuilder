// Era + zoning content validation (M10, §12.7). The era ladder is the one content kind whose
// *shape* — not just its references — can be wrong in a way that softlocks a run: two starting
// eras, a duplicate rank, or an "any N of M" gate asking for more than it lists. Each of those is
// caught at load rather than mid-play, so a data bug is a failed build, never a stuck save.

import { describe, it, expect } from 'vitest'
import { createRegistry, ContentValidationError } from './registry'
import type { BuildingAdjacencyBonus, ContentCatalog, EraDef } from '../../types/content'

const wood = { id: 'wood', name: 'Wood', baseCap: 100 }
const grass = { id: 'grass', name: 'Grass', buildable: true }
const house = { id: 'house', name: 'House', cost: {}, components: [] }

/** A catalog with the given eras (and one building, for zoning-rule tests). */
const withEras = (...eras: EraDef[]): ContentCatalog => ({
  resources: [wood],
  terrain: [grass],
  buildings: [house],
  eras,
})

const start: EraDef = { id: 'one', name: 'One', description: '', order: 0 }
const second: EraDef = {
  id: 'two',
  name: 'Two',
  description: '',
  order: 1,
  advancement: {
    cost: { wood: 10 },
    conditions: [
      { kind: 'totalProduced', resourceId: 'wood', min: 10 },
      { kind: 'peakPopulation', min: 5 },
    ],
    requireAnyOf: 1,
  },
}

describe('a well-formed era ladder', () => {
  it('validates and is served in ascending order', () => {
    const reg = createRegistry(withEras(second, start)) // deliberately out of order in the catalog
    expect(reg.allEras().map((e) => e.id)).toEqual(['one', 'two'])
    expect(reg.getEra('two').order).toBe(1)
    expect(reg.findEra('nope')).toBeUndefined()
  })

  it('an absent era ladder is valid substrate (the pre-M10 game)', () => {
    const reg = createRegistry({ resources: [wood], terrain: [grass], buildings: [house] })
    expect(reg.allEras()).toEqual([])
  })
})

describe('ladder shape', () => {
  it('rejects two starting eras (an ambiguous entrance)', () => {
    const other: EraDef = { id: 'alt', name: 'Alt', description: '', order: 1 }
    expect(() => createRegistry(withEras(start, other))).toThrow(/exactly one starting era/)
  })

  it('rejects a ladder with no starting era (nothing to begin on)', () => {
    expect(() => createRegistry(withEras(second))).toThrow(ContentValidationError)
  })

  it('rejects duplicate ranks — the ladder must be totally ordered', () => {
    const clash: EraDef = { ...second, id: 'clash', order: 0 }
    expect(() => createRegistry(withEras(start, clash))).toThrow(/totally ordered/)
  })

  it('rejects a gated era below the starting era (earlier rungs would be unreachable)', () => {
    const belowStart: EraDef = { ...second, order: -1 }
    expect(() => createRegistry(withEras(start, belowStart))).toThrow(/starting era must be the/)
  })

  it('rejects duplicate ids', () => {
    expect(() => createRegistry(withEras(start, { ...start }))).toThrow(/Duplicate era/)
  })
})

describe('advancement gate references and bounds', () => {
  const gated = (advancement: EraDef['advancement']): ContentCatalog =>
    withEras(start, { ...second, advancement })

  it('rejects a basket naming an unknown resource', () => {
    expect(() => createRegistry(gated({ ...second.advancement!, cost: { plutonium: 1 } }))).toThrow(
      /plutonium/,
    )
  })

  it('rejects a condition on an unknown resource', () => {
    expect(() =>
      createRegistry(
        gated({
          ...second.advancement!,
          conditions: [{ kind: 'totalProduced', resourceId: 'plutonium', min: 1 }],
        }),
      ),
    ).toThrow(/plutonium/)
  })

  it('rejects a non-positive threshold (a condition that is met before you start)', () => {
    expect(() =>
      createRegistry(
        gated({ ...second.advancement!, conditions: [{ kind: 'peakPopulation', min: 0 }] }),
      ),
    ).toThrow(/non-positive condition threshold/)
  })

  it('rejects requiring more conditions than the menu lists (an unsatisfiable gate)', () => {
    expect(() => createRegistry(gated({ ...second.advancement!, requireAnyOf: 3 }))).toThrow(
      /must be between 1 and the number listed/,
    )
    expect(() => createRegistry(gated({ ...second.advancement!, requireAnyOf: 0 }))).toThrow(
      /must be between 1 and the number listed/,
    )
  })

  it('rejects a hard requirement naming an era that does not exist', () => {
    expect(() =>
      createRegistry(
        gated({ ...second.advancement!, requires: [{ kind: 'eraAtLeast', eraId: 'atlantis' }] }),
      ),
    ).toThrow(/unknown era "atlantis"/)
  })
})

describe('zoning rule references (M10, D27)', () => {
  const withZoning = (neighborBonuses: ReadonlyArray<BuildingAdjacencyBonus>): ContentCatalog => ({
    resources: [wood],
    terrain: [grass],
    buildings: [{ ...house, neighborBonuses }],
    eras: [start],
  })

  it('rejects a rule keyed on a building that does not exist', () => {
    expect(() =>
      createRegistry(withZoning([{ defId: 'ghost', percentPerNeighbor: -0.1 }])),
    ).toThrow(/unknown building "ghost"/)
  })

  it('rejects an inert zero-percent rule (silently never fires, hard to notice in play)', () => {
    expect(() => createRegistry(withZoning([{ defId: 'house', percentPerNeighbor: 0 }]))).toThrow(
      /zero-percent neighbour rule/,
    )
  })

  it('rejects a rule gated on an era that does not exist', () => {
    expect(() =>
      createRegistry(
        withZoning([
          {
            defId: 'house',
            percentPerNeighbor: -0.1,
            requires: [{ kind: 'eraAtLeast', eraId: 'atlantis' }],
          },
        ]),
      ),
    ).toThrow(/unknown era "atlantis"/)
  })

  it('accepts a well-formed, era-gated rule', () => {
    expect(() =>
      createRegistry(
        withZoning([
          {
            defId: 'house',
            percentPerNeighbor: -0.15,
            requires: [{ kind: 'eraAtLeast', eraId: 'one' }],
          },
        ]),
      ),
    ).not.toThrow()
  })
})
