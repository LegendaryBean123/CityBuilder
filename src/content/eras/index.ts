// Era definitions (data, no logic — D6, M10). The macro progression ladder is a content
// artifact: each era is a row here, and *what it does* is expressed by other content pointing
// back at it with `{kind:'eraAtLeast'}` requirements — buildings that reveal, technologies that
// open, zoning rules that switch on. Nothing here is engine logic; adding a fourth era is a row
// in this file plus era gates on the content it should unlock.
//
// Three eras ship (R2's lean v1.0 target of "~3 eras, fully realized"; GDD §56 compresses its
// six-era arc into this set), and each is a genuinely different *lens*, per Pillar 6 and the
// §54 rule that an era introduces a new mechanic rather than a multiplier:
//
//   1. Settlement — extract and place. Terrain adjacency and staffing are the whole puzzle.
//      Binding constraint: raw throughput and labour.
//   2. Village    — REFINE. The chain tier (Sawmill → Planks → Workshop → Tools) reveals, and
//      the map suddenly has two rival appetites: timber and stone. The verb is new (turn one
//      resource into another) and the board is re-solved because refiners compete with
//      extractors for the same scarce terrain.
//      Binding constraint: refined throughput.
//   3. Town       — ZONE and RESEARCH. Research reveals (the whole M9 tree), and — the headline —
//      **zoning rules switch on**: industry is penalised beside housing and rewarded beside its
//      supplier (D27). Not one number changed: the *scoring function of every tile* changed, so
//      the city the player spent hours perfecting is suddenly worth re-solving. This is the
//      "my whole layout is now suboptimal — fresh puzzle!" moment the milestone exists to
//      produce, and it costs the player nothing they already own (GDD §55).
//      Binding constraint: land and layout quality.
//
// Advancement gates are GDD §55's "small required core + any N of M": the core is a one-time
// resource basket, the menu is statistics queries spanning playstyles (output, population,
// spatial growth, rearrangement, tech depth), and you pick which to satisfy. A specialist
// advances through their own strengths; nobody is forced to invest in everything (review F4).

import type { EraDef } from '../../types/content'
import { WOOD, FOOD, STONE, PLANKS, TOOLS } from '../resources'

export const SETTLEMENT = 'settlement'
export const VILLAGE = 'village'
export const TOWN = 'town'

// [tuning] Advancement baskets. Priced as a *real* one-time project — a visible saving goal, but
// never so steep that the era becomes a grind (GDD §55's anti-grind clause). Each basket is
// denominated in the tier the *current* era produces, so paying it is a natural use of what you
// already make rather than a detour.
const VILLAGE_COST = { [WOOD]: 150, [STONE]: 50 }
const TOWN_COST = { [PLANKS]: 60, [TOOLS]: 20 }

// [tuning] Condition thresholds. Sized against the ~2–3 h-per-era pacing target (§31 Q4, §57),
// with the *menu* deliberately wider than the requirement so two comfortable routes always exist.
const VILLAGE_ANY_OF = 2
const TOWN_ANY_OF = 2

export const eras: ReadonlyArray<EraDef> = [
  {
    id: SETTLEMENT,
    name: 'Primitive Settlement',
    description:
      'Hand-gather, automate your first extractors, and learn that where a building sits changes what it makes.',
    order: 0,
    // No advancement: this is where every run begins (the registry validates there is exactly one
    // such era and that it is the lowest rung).
  },
  {
    id: VILLAGE,
    name: 'Village',
    description:
      'Refining arrives: the Sawmill and Workshop turn raw materials into Planks and Tools — and compete with your extractors for the same forest and rock.',
    order: 1,
    advancement: {
      cost: VILLAGE_COST,
      // A menu spanning the early lanes: pour out raw output (Industry), grow a population
      // (Society), cover the board (spatial), or tinker with what you have (the cozy optimiser).
      // Any two — so a wide builder and a tall optimiser both advance on their own terms.
      conditions: [
        { kind: 'totalProduced', resourceId: WOOD, min: 400 },
        { kind: 'totalProduced', resourceId: FOOD, min: 300 },
        { kind: 'peakPopulation', min: 10 },
        { kind: 'buildingsPlaced', min: 8 },
        { kind: 'buildingsMoved', min: 5 },
      ],
      requireAnyOf: VILLAGE_ANY_OF,
    },
  },
  {
    id: TOWN,
    name: 'Town',
    description:
      'The town charters itself: research opens, and zoning begins to bite — industry sours the homes beside it and thrives beside its suppliers.',
    order: 2,
    advancement: {
      cost: TOWN_COST,
      // The mid-game menu moves up a tier: refined output (Industry), a larger citizenry
      // (Society), a bigger footprint (spatial), or a heavily re-optimised board (the optimiser).
      conditions: [
        { kind: 'totalProduced', resourceId: PLANKS, min: 250 },
        { kind: 'totalProduced', resourceId: TOOLS, min: 60 },
        { kind: 'peakPopulation', min: 18 },
        { kind: 'buildingsPlaced', min: 16 },
        { kind: 'buildingsMoved', min: 15 },
        { kind: 'landExpansions', min: 3 },
      ],
      requireAnyOf: TOWN_ANY_OF,
    },
  },
]
