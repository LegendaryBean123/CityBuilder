// The spatial service: the queryable Spatial Service the TDD calls for (§3.5),
// and the answer to its explicit performance warning — "do NOT recompute spatial
// queries every tick." It memoises the SpatialIndex on the *identity* of the
// (map, entities) pair. Because the sim updates state immutably with structural
// sharing (D2), those references change only when a placement op ran (place/move/
// remove replaces the entities array); an ordinary production tick leaves them
// untouched, so the very next `index()` call returns the cached index. Placement
// is therefore the sole invalidator — for free, with no manual cache-busting and
// no hidden mutable state that could desync the sim (a rebuild equals the cache).
//
// A WeakMap keyed on the entities array lets many concurrent boards (offline
// replay, tests) each keep their own cache without leaking.

import type { MapState } from '../../types/state'
import { buildSpatialIndex, type PlacedEntity, type SpatialIndex } from './spatialIndex'

export interface SpatialService {
  /**
   * The memoised index for a board. Rebuilt only when `map` or `entities` identity
   * differs from the last call for that entities array (i.e. on a placement op).
   */
  index(map: MapState, entities: ReadonlyArray<PlacedEntity>): SpatialIndex
}

interface CacheEntry {
  readonly map: MapState
  readonly index: SpatialIndex
}

export function createSpatialService(): SpatialService {
  // Keyed on the entities array so a placement (new array) misses and rebuilds,
  // while an unchanged array hits. The nested `map` check invalidates on the
  // rarer case of the terrain map changing under a stable entities array.
  const cache = new WeakMap<ReadonlyArray<PlacedEntity>, CacheEntry>()

  return {
    index(map, entities) {
      const cached = cache.get(entities)
      if (cached && cached.map === map) return cached.index
      const index = buildSpatialIndex(map, entities)
      cache.set(entities, { map, index })
      return index
    },
  }
}
