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
export const MARKET = 'market'

// [tuning] Unlock gates (M4, R5) — the milestone cadence, authored as data on the
// defs below. Quarry appears once you've built a few things; the Market is the
// reward for a growing population. Non-sticky (derived), so lowering below a gate
// re-locks the *buy* option (the placed building stays) — legible and recoverable.
const QUARRY_UNLOCK_BUILDINGS = 3
const MARKET_UNLOCK_POPULATION = 8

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
    // Unlocks once the player has placed a few buildings (R5) — the first taste of
    // the milestone cadence, driving them toward Stone and, later, the Market.
    requires: [{ kind: 'buildingCount', min: QUARRY_UNLOCK_BUILDINGS }],
  },
  {
    id: MARKET,
    name: 'Market',
    // [tuning] Costs Wood + Stone, so the Market pulls the player through the Quarry
    // → Stone economy first. The second, higher rung of the buy cadence.
    cost: { [WOOD]: 60, [STONE]: 20 },
    // The Market is the SECOND adjacency rule (M4, D14): a radius aura that boosts
    // every producer within 2 tiles by +15%, applied as a `type:'market'` modifier
    // source. It employs no one and produces nothing itself — its whole cost is a
    // board tile and the placement puzzle of centring it over your producers, which
    // is exactly the "Rearrange" pull the retention loop wants.
    // [tuning] radius 2 (a 5×5 footprint) and +15% chosen to reward good centring
    // without a single market blanketing a small board.
    components: [{ kind: 'service_aura', radius: 2, percent: 0.15 }],
    // Unlocks at population 8 (R5) — the reward for the growth loop, and the reason
    // it needs Farms + Houses first.
    requires: [{ kind: 'population', min: MARKET_UNLOCK_POPULATION }],
  },
]
