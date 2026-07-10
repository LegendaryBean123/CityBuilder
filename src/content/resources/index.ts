// Resource definitions (data, no logic — D6). M1 ships only Wood, the cold-start
// currency; Stone and Food arrive with the Quarry/Farm in M2. Adding a resource
// is a data edit here, never an engine change.

import type { ResourceDef } from '../../types/content'

export const WOOD = 'wood'

export const resources: ReadonlyArray<ResourceDef> = [
  {
    id: WOOD,
    name: 'Wood',
    // [tuning] Generous cap so the M1 spine doesn't overflow before the grid
    // (M2) and land-expansion pressure exist. Overflow above this is wasted.
    baseCap: 1000,
  },
]
