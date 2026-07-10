// Building definitions (data, no logic — D6). M1 ships only the Lumber Camp: the
// one auto-producer that turns the manual gather into passive income (the A3
// "now it does it for me" hook). Quarry/Farm/House/Market arrive in M2–M3.

import type { BuildingDef } from '../../types/content'
import { WOOD } from '../resources'

export const LUMBER_CAMP = 'lumber_camp'

export const buildings: ReadonlyArray<BuildingDef> = [
  {
    id: LUMBER_CAMP,
    name: 'Lumber Camp',
    // [tuning] ~25 taps to afford the first one (MVP: "~25 to first build").
    cost: { [WOOD]: 25 },
    components: [
      {
        kind: 'producer',
        // [tuning] 1 Wood/sec at full effectiveness. Staffing (M2) and forest
        // adjacency (M2) will modulate this through the modifier stack; in M1 it
        // runs flat at base rate.
        outputs: [{ resourceId: WOOD, ratePerSec: 1 }],
      },
    ],
  },
]
