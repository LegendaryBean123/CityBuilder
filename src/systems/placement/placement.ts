// Placement system (§3.5): the board ops — place / move / remove — plus spatial
// undo (D5). Pure over CityState (no React, no wall-clock, no randomness): given a
// city + a spatial action → the next city. Validation reads terrain rules from the
// registry (buildable?) and occupancy from the cached spatial index, so no gameplay
// system hardcodes board rules and nothing rebuilds neighbour data per tick.
//
// The purchase≠placement seam (§3.6): buying credits `inventory`; placing consumes
// one and creates a positioned entity; removing returns one. Every op records its
// inverse on the bounded undo stack, and undo replays that inverse — the economy
// keeps ticking and is never rolled back.

import type { CityState, EntityState, GridPosition, SpatialUndoEntry } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { inBounds } from '../../engine/spatial/grid'

// [tuning] Bound the undo history so saves stay small; older ops fall off the back.
const MAX_UNDO = 50

export interface PlacementResult {
  readonly city: CityState
  /** Whether the op was applied. On false the city is returned unchanged (identity preserved). */
  readonly ok: boolean
  /** The affected entity (place/move), when applicable. */
  readonly entity?: EntityState
}

export interface Placeability {
  readonly ok: boolean
  /** Why placement is invalid, for the UI ghost. Absent when ok. */
  readonly reason?:
    'out-of-bounds' | 'not-buildable' | 'occupied' | 'no-inventory' | 'unknown-building'
}

/** Push an inverse op, keeping the stack bounded (newest last). */
function pushUndo(
  stack: ReadonlyArray<SpatialUndoEntry>,
  entry: SpatialUndoEntry,
): SpatialUndoEntry[] {
  const next = [...stack, entry]
  return next.length > MAX_UNDO ? next.slice(next.length - MAX_UNDO) : next
}

/** Count of `defId` currently in inventory. */
function inventoryCount(city: CityState, defId: string): number {
  return city.inventory[defId] ?? 0
}

function adjustInventory(city: CityState, defId: string, delta: number): CityState {
  const next = (city.inventory[defId] ?? 0) + delta
  const inventory = { ...city.inventory }
  if (next <= 0) delete inventory[defId]
  else inventory[defId] = next
  return { ...city, inventory }
}

/**
 * Whether `defId` can be placed at (x, y): the building exists, the player owns an
 * unplaced copy, the tile is in bounds, its terrain is buildable, and it's empty.
 * Shared by `placeBuilding` and the UI's validity preview — one source of truth.
 */
export function canPlace(
  city: CityState,
  defId: string,
  x: number,
  y: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): Placeability {
  if (!registry.findBuilding(defId)) return { ok: false, reason: 'unknown-building' }
  if (inventoryCount(city, defId) <= 0) return { ok: false, reason: 'no-inventory' }
  if (!inBounds(x, y, city.map)) return { ok: false, reason: 'out-of-bounds' }

  const index = spatial.index(city.map, city.entities)
  const terrainId = index.terrainAt(x, y)
  const terrain = terrainId ? registry.findTerrain(terrainId) : undefined
  if (!terrain || !terrain.buildable) return { ok: false, reason: 'not-buildable' }
  if (index.isOccupied(x, y)) return { ok: false, reason: 'occupied' }

  return { ok: true }
}

/**
 * Place an owned building at (x, y): debit inventory, append a positioned entity
 * with a deterministic counter-based id, and record the inverse for undo. Returns
 * the city unchanged with ok=false if placement is invalid.
 */
export function placeBuilding(
  city: CityState,
  defId: string,
  x: number,
  y: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): PlacementResult {
  if (!canPlace(city, defId, x, y, registry, spatial).ok) return { city, ok: false }

  const entity: EntityState = { id: `e${city.nextEntityId}`, defId, position: { x, y }, workers: 0 }
  const debited = adjustInventory(city, defId, -1)
  const nextCity: CityState = {
    ...debited,
    entities: [...debited.entities, entity],
    nextEntityId: debited.nextEntityId + 1,
    undo: pushUndo(debited.undo, { kind: 'place', entityId: entity.id, defId }),
  }
  return { city: nextCity, ok: true, entity }
}

/**
 * Whether `entityId` may move to (x, y): the entity exists, the target is in
 * bounds, buildable, and empty (an occupant that *is* the mover doesn't block).
 * Shared by `moveBuilding` and the UI's move preview.
 */
export function canMove(
  city: CityState,
  entityId: string,
  x: number,
  y: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): Placeability {
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return { ok: false, reason: 'unknown-building' }
  if (!inBounds(x, y, city.map)) return { ok: false, reason: 'out-of-bounds' }

  const index = spatial.index(city.map, city.entities)
  const terrainId = index.terrainAt(x, y)
  const terrain = terrainId ? registry.findTerrain(terrainId) : undefined
  if (!terrain || !terrain.buildable) return { ok: false, reason: 'not-buildable' }
  const occupantId = index.entityIdAt(x, y)
  if (occupantId !== undefined && occupantId !== entityId) return { ok: false, reason: 'occupied' }

  return { ok: true }
}

/**
 * Move a placed entity to (x, y). Valid per `canMove` and not a no-op move onto its
 * own tile. Records the prior position for undo.
 */
export function moveBuilding(
  city: CityState,
  entityId: string,
  x: number,
  y: number,
  registry: ContentRegistry,
  spatial: SpatialService,
): PlacementResult {
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return { city, ok: false }
  if (entity.position.x === x && entity.position.y === y) return { city, ok: false }
  if (!canMove(city, entityId, x, y, registry, spatial).ok) return { city, ok: false }

  const from: GridPosition = entity.position
  const moved: EntityState = { ...entity, position: { x, y } }
  const nextCity: CityState = {
    ...city,
    entities: city.entities.map((e) => (e.id === entityId ? moved : e)),
    undo: pushUndo(city.undo, { kind: 'move', entityId, from }),
  }
  return { city: nextCity, ok: true, entity: moved }
}

/**
 * Remove a placed entity, returning one copy to inventory and recording the inverse
 * (the full entity) so undo can recreate it exactly.
 */
export function removeBuilding(city: CityState, entityId: string): PlacementResult {
  const entity = city.entities.find((e) => e.id === entityId)
  if (!entity) return { city, ok: false }

  const returned = adjustInventory(city, entity.defId, 1)
  const nextCity: CityState = {
    ...returned,
    entities: returned.entities.filter((e) => e.id !== entityId),
    undo: pushUndo(returned.undo, { kind: 'remove', entity }),
  }
  // Return the removed entity so the caller can emit the freed-worker delta: removing a
  // staffed building unassigns its workers, which must not be a silent unstaffing (M3).
  return { city: nextCity, ok: true, entity }
}

/**
 * Undo the newest spatial op by applying its inverse (D5): un-place → remove +
 * refund inventory; un-move → restore position; un-remove → recreate + re-debit
 * inventory. No-op (ok=false) when the stack is empty.
 */
export function undoSpatial(city: CityState): PlacementResult {
  if (city.undo.length === 0) return { city, ok: false }
  const entry = city.undo[city.undo.length - 1]
  const rest = city.undo.slice(0, -1)

  switch (entry.kind) {
    case 'place': {
      // Reverse a placement: drop the entity, return the copy to inventory.
      const refunded = adjustInventory({ ...city, undo: rest }, entry.defId, 1)
      return {
        city: { ...refunded, entities: refunded.entities.filter((e) => e.id !== entry.entityId) },
        ok: true,
      }
    }
    case 'move': {
      // Reverse a move: put the entity back at its prior position.
      const entities = city.entities.map((e) =>
        e.id === entry.entityId ? { ...e, position: entry.from } : e,
      )
      return { city: { ...city, entities, undo: rest }, ok: true }
    }
    case 'remove': {
      // Reverse a removal: recreate the entity, take a copy back out of inventory.
      const debited = adjustInventory({ ...city, undo: rest }, entry.entity.defId, -1)
      return { city: { ...debited, entities: [...debited.entities, entry.entity] }, ok: true }
    }
    default: {
      const _never: never = entry
      return _never
    }
  }
}
