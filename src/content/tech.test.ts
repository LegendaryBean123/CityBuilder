// Technology content validation (M9, §12.7): the registry must fail loudly at load on a bad
// tech data row — an unresolved cost/prereq/modifier reference, a duplicate id, or a *cycle* in
// the prerequisite graph (it must be a DAG). Catching these at startup, never mid-play, is what
// keeps "adding a tech is a safe data edit" true.

import { describe, it, expect } from 'vitest'
import { createRegistry, ContentValidationError } from '../engine/registry/registry'
import type { ContentCatalog, TechDef } from '../types/content'
import { buildRegistry } from './index'

const wood = { id: 'wood', name: 'Wood', baseCap: 100 }
const base = { resources: [wood], terrain: [], buildings: [] }
const tech = (over: Partial<TechDef> & { id: string }): TechDef => ({
  name: over.id,
  description: '',
  branch: 'x',
  tier: 1,
  cost: { wood: 1 },
  ...over,
})

describe('the real catalog is valid', () => {
  it('builds the registry without throwing (tech tree included)', () => {
    expect(() => buildRegistry()).not.toThrow()
  })

  it('serves technologies by id', () => {
    const reg = buildRegistry()
    expect(reg.allTech().length).toBeGreaterThan(0)
    expect(reg.findTech('improved_tools')?.name).toBe('Improved Toolmaking')
    expect(reg.findTech('nope')).toBeUndefined()
  })
})

describe('reference validation', () => {
  it('rejects a tech that costs an unknown resource', () => {
    const bad: ContentCatalog = { ...base, technologies: [tech({ id: 't', cost: { gold: 5 } })] }
    expect(() => createRegistry(bad)).toThrow(/gold/)
  })

  it('rejects a tech whose prerequisite names an unknown tech', () => {
    const bad: ContentCatalog = {
      ...base,
      technologies: [tech({ id: 't', requires: [{ kind: 'techUnlocked', techId: 'ghost' }] })],
    }
    expect(() => createRegistry(bad)).toThrow(/ghost/)
  })

  it('rejects a tech modifier that targets an unknown resource', () => {
    const bad: ContentCatalog = {
      ...base,
      technologies: [
        tech({
          id: 't',
          modifiers: [
            { percent: 0.1, target: { kind: 'producesResource', resourceId: 'plutonium' } },
          ],
        }),
      ],
    }
    expect(() => createRegistry(bad)).toThrow(/plutonium/)
  })

  it('rejects a building gated on an unknown tech', () => {
    const bad: ContentCatalog = {
      ...base,
      buildings: [
        {
          id: 'x',
          name: 'X',
          cost: { wood: 1 },
          components: [],
          requires: [{ kind: 'techUnlocked', techId: 'ghost' }],
        },
      ],
    }
    expect(() => createRegistry(bad)).toThrow(/ghost/)
  })

  it('rejects duplicate tech ids', () => {
    const bad: ContentCatalog = {
      ...base,
      technologies: [tech({ id: 'dup' }), tech({ id: 'dup' })],
    }
    expect(() => createRegistry(bad)).toThrow(ContentValidationError)
  })
})

describe('the prerequisite graph must be a DAG', () => {
  it('rejects a direct cycle (a → b → a)', () => {
    const bad: ContentCatalog = {
      ...base,
      technologies: [
        tech({ id: 'a', requires: [{ kind: 'techUnlocked', techId: 'b' }] }),
        tech({ id: 'b', requires: [{ kind: 'techUnlocked', techId: 'a' }] }),
      ],
    }
    expect(() => createRegistry(bad)).toThrow(/cycle/i)
  })

  it('rejects a self-cycle (a requires a)', () => {
    const bad: ContentCatalog = {
      ...base,
      technologies: [tech({ id: 'a', requires: [{ kind: 'techUnlocked', techId: 'a' }] })],
    }
    expect(() => createRegistry(bad)).toThrow(/cycle/i)
  })

  it('accepts a valid diamond (shared prereq, no cycle)', () => {
    const ok: ContentCatalog = {
      ...base,
      technologies: [
        tech({ id: 'root' }),
        tech({ id: 'left', requires: [{ kind: 'techUnlocked', techId: 'root' }] }),
        tech({ id: 'right', requires: [{ kind: 'techUnlocked', techId: 'root' }] }),
        tech({
          id: 'join',
          requires: [
            { kind: 'techUnlocked', techId: 'left' },
            { kind: 'techUnlocked', techId: 'right' },
          ],
        }),
      ],
    }
    expect(() => createRegistry(ok)).not.toThrow()
  })
})
