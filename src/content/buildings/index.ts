// Building definitions (data, no logic — D6). M1 shipped the Lumber Camp; M3 adds
// the Farm (Food), House (population capacity), and Quarry (Stone), and gives every
// producer a Workforce component so output scales with staffing (P1). Behaviour is
// entirely in data: the systems read what a def *says* (a producer's outputs, a
// workforce's capacity, a housing's capacity, an adjacency rule) — never a hardcoded
// id branch. Adding a building is a data edit here.

import type { BuildingDef } from '../../types/content'
import { FOOD, STONE, WOOD } from '../resources'
import { FOREST, ROCK } from '../terrain'

export const LUMBER_CAMP = 'lumber_camp'
export const FARM = 'farm'
export const HOUSE = 'house'
export const QUARRY = 'quarry'

// [tuning] Shared worker-slot count for the M3 producers. Two slots per building
// makes partial staffing (50%) a visible, forgiving state (P1) without deep micro.
const WORKER_SLOTS = 2

export const buildings: ReadonlyArray<BuildingDef> = [
  {
    id: LUMBER_CAMP,
    name: 'Lumber Camp',
    // [tuning] ~25 taps to afford the first one (MVP: "~25 to first build").
    cost: { [WOOD]: 25 },
    components: [
      {
        kind: 'producer',
        // [tuning] 1 Wood/sec at *full* staffing. Staffing (P1) and forest
        // adjacency both modulate this through the modifier stack (D4).
        outputs: [{ resourceId: WOOD, ratePerSec: 1 }],
      },
      { kind: 'workforce', capacity: WORKER_SLOTS },
    ],
    // The first live modifier source (D4): +10% Wood per orthogonally-adjacent
    // forest tile. [tuning] band chosen so placement "matters but isn't solved"
    // (playtest A7) — four forests ≈ +40%, a meaningful but non-dominant swing.
    adjacencyBonuses: [{ terrain: FOREST, percentPerTile: 0.1 }],
  },
  {
    id: FARM,
    name: 'Farm',
    // [tuning] Cheap Wood cost so the food sink comes online early in the loop.
    cost: { [WOOD]: 20 },
    components: [
      {
        kind: 'producer',
        // [tuning] 1 Food/sec at full staffing. One fully-staffed Farm feeds
        // ~20 citizens (0.1 Food/s each) — food is deliberately abundant so the
        // binding constraint is usually housing/labour, not starvation.
        outputs: [{ resourceId: FOOD, ratePerSec: 1 }],
      },
      { kind: 'workforce', capacity: WORKER_SLOTS },
    ],
  },
  {
    id: HOUSE,
    name: 'House',
    // [tuning] Wood-only cost; houses are the population-capacity lever.
    cost: { [WOOD]: 30 },
    // A House produces nothing and employs no one — it only raises housing
    // capacity, the ceiling population grows toward (M3).
    components: [{ kind: 'housing', capacity: 4 }],
  },
  {
    id: QUARRY,
    name: 'Quarry',
    // [tuning] Costs Wood; unlocks the Stone economy.
    cost: { [WOOD]: 35 },
    components: [
      {
        kind: 'producer',
        // [tuning] 0.5 Stone/sec at full staffing — slower than Wood/Food; Stone
        // is a construction input, not a flow sink.
        outputs: [{ resourceId: STONE, ratePerSec: 0.5 }],
      },
      { kind: 'workforce', capacity: WORKER_SLOTS },
    ],
    // Rock adjacency reuses the M2 terrain-adjacency seam (D11): +10% Stone per
    // orthogonally-adjacent rock node, so where you sink a Quarry matters too.
    adjacencyBonuses: [{ terrain: ROCK, percentPerTile: 0.1 }],
  },
]
