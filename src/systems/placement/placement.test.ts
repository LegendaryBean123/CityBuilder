import { describe, it, expect } from 'vitest'
import { emptyStats } from '../stats'
import { emptyResearch } from '../tech'
import { canPlace, placeBuilding, moveBuilding, removeBuilding, undoSpatial } from './placement'
import { createSpatialService } from '../../engine/spatial/spatialService'
import { buildRegistry, LUMBER_CAMP, WOOD } from '../../content'
import type { CityState } from '../../types/state'

const registry = buildRegistry()

// A hand-built 3×3 board so we know exactly where each terrain is:
//   (0,0)grass  (1,0)forest (2,0)grass
//   (0,1)grass  (1,1)grass  (2,1)water
//   (0,2)rock   (1,2)grass  (2,2)grass
const baseCity = (inventory: Record<string, number> = { [LUMBER_CAMP]: 2 }): CityState => ({
  map: {
    width: 3,
    height: 3,
    tiles: ['grass', 'forest', 'grass', 'grass', 'grass', 'water', 'rock', 'grass', 'grass'],
  },
  resources: { [WOOD]: { amount: 0, cap: 1000 } },
  entities: [],
  inventory,
  population: 3,
  growth: 0,
  nextEntityId: 1,
  undo: [],
  rng: { seed: 1, cursor: 0 },
  research: emptyResearch(),
  stats: emptyStats(),
})

const fresh = () => ({ city: baseCity(), spatial: createSpatialService() })

describe('placement validity', () => {
  it('accepts an empty, buildable, in-inventory tile', () => {
    const { city, spatial } = fresh()
    expect(canPlace(city, LUMBER_CAMP, 0, 0, registry, spatial)).toEqual({ ok: true })
  })

  it('rejects non-buildable terrain (forest, water, rock)', () => {
    const { city, spatial } = fresh()
    expect(canPlace(city, LUMBER_CAMP, 1, 0, registry, spatial).reason).toBe('not-buildable') // forest
    expect(canPlace(city, LUMBER_CAMP, 2, 1, registry, spatial).reason).toBe('not-buildable') // water
    expect(canPlace(city, LUMBER_CAMP, 0, 2, registry, spatial).reason).toBe('not-buildable') // rock
  })

  it('rejects out-of-bounds tiles', () => {
    const { city, spatial } = fresh()
    expect(canPlace(city, LUMBER_CAMP, 5, 5, registry, spatial).reason).toBe('out-of-bounds')
  })

  it('rejects when nothing of that building is in inventory', () => {
    const spatial = createSpatialService()
    expect(canPlace(baseCity({}), LUMBER_CAMP, 0, 0, registry, spatial).reason).toBe('no-inventory')
  })
})

describe('place', () => {
  it('creates a positioned entity, consumes inventory, records undo', () => {
    const { city, spatial } = fresh()
    const { city: next, ok, entity } = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial)
    expect(ok).toBe(true)
    expect(entity).toEqual({ id: 'e1', defId: LUMBER_CAMP, position: { x: 0, y: 0 }, workers: 0 })
    expect(next.entities).toHaveLength(1)
    expect(next.inventory[LUMBER_CAMP]).toBe(1) // 2 → 1
    expect(next.undo[next.undo.length - 1]).toEqual({
      kind: 'place',
      entityId: 'e1',
      defId: LUMBER_CAMP,
    })
  })

  it('rejects placing onto an occupied tile', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const { ok } = placeBuilding(placed, LUMBER_CAMP, 0, 0, registry, spatial)
    expect(ok).toBe(false)
  })

  it('returns the city unchanged on an invalid placement', () => {
    const { city, spatial } = fresh()
    const { city: next, ok } = placeBuilding(city, LUMBER_CAMP, 1, 0, registry, spatial) // forest
    expect(ok).toBe(false)
    expect(next).toBe(city)
  })
})

describe('move', () => {
  it('relocates a placed entity and records the prior position', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const { city: next, ok } = moveBuilding(placed, 'e1', 0, 1, registry, spatial)
    expect(ok).toBe(true)
    expect(next.entities[0].position).toEqual({ x: 0, y: 1 })
    expect(next.undo[next.undo.length - 1]).toEqual({
      kind: 'move',
      entityId: 'e1',
      from: { x: 0, y: 0 },
    })
  })

  it('rejects moving onto another entity or non-buildable terrain', () => {
    const { city, spatial } = fresh()
    let s = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    s = placeBuilding(s, LUMBER_CAMP, 2, 0, registry, spatial).city
    expect(moveBuilding(s, 'e1', 2, 0, registry, spatial).ok).toBe(false) // occupied
    expect(moveBuilding(s, 'e1', 1, 0, registry, spatial).ok).toBe(false) // forest
  })
})

describe('remove', () => {
  it('removes the entity and returns it to inventory', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const { city: next, ok } = removeBuilding(placed, 'e1')
    expect(ok).toBe(true)
    expect(next.entities).toHaveLength(0)
    expect(next.inventory[LUMBER_CAMP]).toBe(2) // 1 (after place) → 2 (returned)
    expect(next.undo[next.undo.length - 1]).toMatchObject({ kind: 'remove', entity: { id: 'e1' } })
  })
})

describe('spatial-only undo (D5)', () => {
  it('undoes a place: entity removed, inventory refunded', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const { city: undone, ok } = undoSpatial(placed)
    expect(ok).toBe(true)
    expect(undone.entities).toHaveLength(0)
    expect(undone.inventory[LUMBER_CAMP]).toBe(2)
    expect(undone.undo).toHaveLength(0)
  })

  it('undoes a move: entity returns to its prior tile', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const moved = moveBuilding(placed, 'e1', 0, 1, registry, spatial).city
    const undone = undoSpatial(moved).city
    expect(undone.entities[0].position).toEqual({ x: 0, y: 0 })
  })

  it('undoes a remove: entity recreated, inventory re-debited', () => {
    const { city, spatial } = fresh()
    const placed = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city
    const removed = removeBuilding(placed, 'e1').city
    const undone = undoSpatial(removed).city
    expect(undone.entities).toHaveLength(1)
    expect(undone.entities[0]).toEqual({
      id: 'e1',
      defId: LUMBER_CAMP,
      position: { x: 0, y: 0 },
      workers: 0,
    })
    expect(undone.inventory[LUMBER_CAMP]).toBe(1)
  })

  it('undoes multiple operations in LIFO order', () => {
    const { city, spatial } = fresh()
    let s = placeBuilding(city, LUMBER_CAMP, 0, 0, registry, spatial).city // place e1
    s = placeBuilding(s, LUMBER_CAMP, 2, 0, registry, spatial).city // place e2
    s = moveBuilding(s, 'e1', 0, 1, registry, spatial).city // move e1
    expect(s.entities).toHaveLength(2)

    s = undoSpatial(s).city // undo move → e1 back at (0,0)
    expect(s.entities.find((e) => e.id === 'e1')!.position).toEqual({ x: 0, y: 0 })

    s = undoSpatial(s).city // undo place e2
    expect(s.entities.map((e) => e.id)).toEqual(['e1'])

    s = undoSpatial(s).city // undo place e1
    expect(s.entities).toHaveLength(0)
    expect(s.inventory[LUMBER_CAMP]).toBe(2)
    expect(undoSpatial(s).ok).toBe(false) // empty stack → no-op
  })
})
