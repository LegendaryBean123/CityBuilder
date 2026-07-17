// Building definitions (data, no logic — D6). M1 ships only the Lumber Camp: the
// one auto-producer that turns the manual gather into passive income (the A3
// "now it does it for me" hook). Quarry/Farm/House/Market arrive in M2–M3.

import type { BuildingDef } from '../../types/content'
import { WOOD } from '../resources'
import { FOREST } from '../terrain'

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
        // [tuning] 1 Wood/sec at full effectiveness. Forest adjacency (below)
        // modulates this through the modifier stack; staffing follows in M3.
        outputs: [{ resourceId: WOOD, ratePerSec: 1 }],
      },
    ],
    // The first live modifier source (D4): +10% Wood per orthogonally-adjacent
    // forest tile. [tuning] band chosen so placement "matters but isn't solved"
    // (playtest A7) — four forests ≈ +40%, a meaningful but non-dominant swing.
    adjacencyBonuses: [{ terrain: FOREST, percentPerTile: 0.1 }],
  },
]
