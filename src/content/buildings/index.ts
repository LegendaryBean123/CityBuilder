// Building definitions (data, no logic — D6). M1 shipped the Lumber Camp; M3 adds
// the Farm (Food), House (population capacity), and Quarry (Stone), and gives every
// producer a Workforce component so output scales with staffing (P1). M7 adds the
// first *production chains* — the Sawmill (Wood → Planks), the multi-input Workshop
// (Planks + Stone → Tools), and the Town Hall (a capstone aura bought with Tools) —
// entirely as data: a recipe is `inputs`/`outputs` on the Producer component, and
// the Sawmill/Workshop want to sit in the timber/stone regions purely by reusing the
// M2 terrain-adjacency seam (D11). Behaviour is entirely in data: the systems read
// what a def *says* (a producer's recipe, a workforce's capacity, an adjacency rule)
// — never a hardcoded id branch. Adding a building — raw or refined — is a data edit here.

import type { BuildingAdjacencyBonus, BuildingDef, Requirement } from '../../types/content'
import { FOOD, STONE, WOOD, PLANKS, TOOLS, RESEARCH } from '../resources'
import { FOREST, ROCK } from '../terrain'
import { ADVANCED_ENGINEERING } from '../tech'
import { TOWN, VILLAGE } from '../eras'

export const LUMBER_CAMP = 'lumber_camp'
export const FARM = 'farm'
export const HOUSE = 'house'
export const QUARRY = 'quarry'
export const MARKET = 'market'
export const SAWMILL = 'sawmill'
export const WORKSHOP = 'workshop'
export const TOWN_HALL = 'town_hall'
export const RESEARCH_LAB = 'research_lab'
export const FOUNDRY = 'foundry'

// [tuning] Unlock gates (M4, R5) — the milestone cadence, authored as data on the
// defs below. Quarry appears once you've built a few things; the Market is the
// reward for a growing population. Non-sticky (derived), so lowering below a gate
// re-locks the *buy* option (the placed building stays) — legible and recoverable.
const QUARRY_UNLOCK_BUILDINGS = 3
const MARKET_UNLOCK_POPULATION = 8

// [tuning] M7 chain gates, re-hung on eras in M10. The refining tier *is* the Village's headline
// mechanic, so reaching the Village is what reveals it — the milestone cadence that used to open
// the Sawmill (a building count) became the era's own advancement gate instead. The intra-tier
// ordering stays as it was: the Workshop still can't open until Planks physically exist, and the
// Town Hall until Tools do, so the chain must still be built in order *within* the era. Two
// requirement kinds side by side, one generic evaluator, no new gate system (D16 → D25 → D26).
const WORKSHOP_UNLOCK_PLANKS = 10
const TOWN_HALL_UNLOCK_TOOLS = 5

// [tuning] M9. The Research Lab opens in the Town — research is that era's reveal — and still
// wants Tools in hand, so RP can start flowing the moment the era arrives without a deadlock
// (you research *after* the Lab produces, never before).
const RESEARCH_LAB_UNLOCK_TOOLS = 5

/** The Village reveal: the refining tier arrives with the era that is *about* refining. */
const REQUIRES_VILLAGE: Requirement = { kind: 'eraAtLeast', eraId: VILLAGE }
/** The Town reveal: research and the industrial upgrades arrive with the chartered town. */
const REQUIRES_TOWN: Requirement = { kind: 'eraAtLeast', eraId: TOWN }

// ── Town-era zoning (M10, D27) ───────────────────────────────────────────────
// The era's headline mechanic, expressed purely as data. Every rule is gated on the Town, so it
// contributes exactly nothing for the first two eras and then, the moment the city charters,
// every industrial tile is re-scored at once — without a single existing building changing,
// moving, or being taken away. That is the "re-solve the city you already own" beat (GDD §14).
//
// The rules are deliberately *two-sided* (GDD §36). Each industrial building both:
//   • dislikes Houses beside it (nuisance — nobody wants to live next to the works), and
//   • likes its own supplier beside it (the goods don't have to travel).
// One-sided synergy would collapse the board into a single blob; the pairing forces a genuine
// tradeoff and makes the optimal city grow *structure* — a working quarter set apart from a
// residential one — which is exactly the legible-city fantasy the GDD is after.
//
// [tuning] Nuisance is sized to sting without punishing (a single adjacent House costs about
// what one good terrain tile earns), and supply proximity is sized to reward but not to make
// clustering mandatory. A building with houses on every side loses real output; one that never
// zones at all is merely playing an older, worse layout — never broken (Pillar 3/8).
const NUISANCE_PER_HOUSE = -0.15
const SUPPLY_PROXIMITY = 0.1

const zoning = (defId: string, percentPerNeighbor: number): BuildingAdjacencyBonus => ({
  defId,
  percentPerNeighbor,
  requires: [REQUIRES_TOWN],
})

// [tuning] Shared worker-slot count for the M3 producers. Two slots per building
// makes partial staffing (50%) a visible, forgiving state (P1) without deep micro.
const WORKER_SLOTS = 2
// [tuning] The Workshop is a larger factory — three slots, so it's a bigger labour
// commitment than a raw extractor and staffing it is a real decision.
const FACTORY_SLOTS = 3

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
  {
    id: SAWMILL,
    name: 'Sawmill',
    // [tuning] Costs Wood + a little Stone — a mid-game structure, priced above the raw
    // extractors so building the refining tier is a deliberate step.
    cost: { [WOOD]: 40, [STONE]: 10 },
    components: [
      {
        kind: 'producer',
        // The FIRST production chain (M7): mill Wood into Planks. [tuning] 2 Wood in →
        // 1 Plank out per second at full staffing, so one fully-fed Sawmill needs two
        // Lumber Camps' worth of Wood — a real ratio to lay out. Inputs and outputs
        // scale together through the modifier stack (adjacency/market/staffing), so the
        // recipe ratio always holds. Starves (produces less) when Wood runs dry.
        inputs: [{ resourceId: WOOD, ratePerSec: 2 }],
        outputs: [{ resourceId: PLANKS, ratePerSec: 1 }],
      },
      { kind: 'workforce', capacity: WORKER_SLOTS },
    ],
    // The Sawmill wants the SAME forest the Lumber Camps do (D11, reused verbatim): +10%
    // throughput per adjacent forest tile. This is how "the Sawmill sits next to its
    // extractor" *emerges* — both compete for the scarce forest tiles, so they cluster
    // into the timber region and the player must decide which tile feeds which. No
    // bespoke "near a lumber camp" rule: the pull is a data-only consequence of shared
    // terrain appetite through the existing adjacency seam.
    adjacencyBonuses: [{ terrain: FOREST, percentPerTile: 0.1 }],
    // Town-era zoning (D27): the mill wants its Lumber Camps close and its neighbours' Houses
    // far. Inert until the Town, then it re-scores the timber quarter the player already built.
    neighborBonuses: [zoning(LUMBER_CAMP, SUPPLY_PROXIMITY), zoning(HOUSE, NUISANCE_PER_HOUSE)],
    // Revealed by the Village — the era whose whole point is that refining now exists (M10).
    requires: [REQUIRES_VILLAGE],
  },
  {
    id: WORKSHOP,
    name: 'Workshop',
    // [tuning] The multi-input factory costs the refined good it descends from (Planks)
    // plus Stone — so you can't build it before the Sawmill chain runs.
    cost: { [PLANKS]: 20, [STONE]: 20 },
    components: [
      {
        kind: 'producer',
        // The SECOND chain and the multi-input proof (M7): forge Planks + Stone into
        // Tools. It needs BOTH inputs present to run — missing either halts it (the
        // starvation test). [tuning] 1 Plank + 1 Stone → 1 Tool/s at full staffing.
        inputs: [
          { resourceId: PLANKS, ratePerSec: 1 },
          { resourceId: STONE, ratePerSec: 1 },
        ],
        outputs: [{ resourceId: TOOLS, ratePerSec: 1 }],
      },
      { kind: 'workforce', capacity: FACTORY_SLOTS },
    ],
    // The Workshop consumes Stone, so it wants the rock region (D11 again): +10%/tile of
    // adjacent rock. Now the map has TWO clustering pulls — timber (Lumber Camps +
    // Sawmills) and stone (Quarries + Workshops) — and the factory that draws from both
    // is torn between them, a genuinely new layout puzzle built from data alone.
    adjacencyBonuses: [{ terrain: ROCK, percentPerTile: 0.1 }],
    // Town-era zoning (D27): the factory draws from the Sawmill, so it wants one adjacent — and
    // it is the dirtiest thing in a small town, so Houses beside it cost the most. The Workshop
    // is where the era's tension lands hardest: it already wants rock (terrain), and now it also
    // wants its supplier close and homes away, on a board that has room for maybe two of those.
    neighborBonuses: [zoning(SAWMILL, SUPPLY_PROXIMITY), zoning(HOUSE, NUISANCE_PER_HOUSE)],
    // Village-revealed like the Sawmill, but still gated on Planks actually existing (R5) — so
    // the chain must be built in order *within* the era. Two requirement kinds, one evaluator.
    requires: [
      REQUIRES_VILLAGE,
      { kind: 'resourceAmount', resourceId: PLANKS, min: WORKSHOP_UNLOCK_PLANKS },
    ],
  },
  {
    id: TOWN_HALL,
    name: 'Town Hall',
    // [tuning] The capstone, bought with Tools + Planks — the sink that gives the whole
    // chain its purpose ("Wood → Planks → Tools → a building that reshapes the board").
    cost: { [TOOLS]: 15, [PLANKS]: 30 },
    // A higher-tier ServiceAura (D14, reused): a wider, stronger Market. Like the Market
    // it employs no one and produces nothing — its value is the placement puzzle of
    // centring a big +25% aura over your densest cluster. Two auras (Market + Town Hall)
    // stack additively within the market modifier type and compose through the D4 stack.
    // [tuning] radius 3 / +25% — clearly better than the Market, worth the Tools.
    components: [{ kind: 'service_aura', radius: 3, percent: 0.25 }],
    // Village-revealed, still gated on Tools existing (R5) — the end of the chain unlocks the
    // thing you built the chain for.
    requires: [
      REQUIRES_VILLAGE,
      { kind: 'resourceAmount', resourceId: TOOLS, min: TOWN_HALL_UNLOCK_TOOLS },
    ],
  },
  {
    id: RESEARCH_LAB,
    name: 'Research Lab',
    // [tuning] Costs Planks + Tools — a late structure that diverts the refined chain into
    // research (the Pillar-4 "growth vs research" tradeoff, GDD §22).
    cost: { [PLANKS]: 20, [TOOLS]: 10 },
    components: [
      {
        kind: 'producer',
        // The RP source (M9, GDD §22): consumes a refined good (Tools) + labor (the workforce
        // slots) and emits Research Points. Reuses the M7 recipe machinery verbatim — RP is just
        // another output. [tuning] 0.5 Tools/s → 1 RP/s at full staffing, so research genuinely
        // competes with the Town Hall (also Tools-hungry) for the chain's output.
        inputs: [{ resourceId: TOOLS, ratePerSec: 0.5 }],
        outputs: [{ resourceId: RESEARCH, ratePerSec: 1 }],
      },
      { kind: 'workforce', capacity: WORKER_SLOTS },
    ],
    // Town-era zoning (D27): a Lab beside the Workshop that supplies its Tools runs better;
    // Houses beside it are merely noisy neighbours, a milder penalty than heavy industry's.
    neighborBonuses: [zoning(WORKSHOP, SUPPLY_PROXIMITY), zoning(HOUSE, NUISANCE_PER_HOUSE / 2)],
    // Research is the Town's reveal (M10) — and still wants Tools in hand, so RP starts flowing
    // as soon as the era arrives. No deadlock: you research *after* the Lab produces RP.
    requires: [
      REQUIRES_TOWN,
      { kind: 'resourceAmount', resourceId: TOOLS, min: RESEARCH_LAB_UNLOCK_TOOLS },
    ],
  },
  {
    id: FOUNDRY,
    name: 'Foundry',
    // [tuning] Costs Tools + Stone — an upgrade you buy once the chain is mature.
    cost: { [TOOLS]: 20, [STONE]: 20 },
    components: [
      {
        kind: 'producer',
        // An unlock-node payoff (M9): a high-yield Tools factory — same recipe shape as the
        // Workshop but double the output per input, so researching Advanced Engineering
        // *changes how you make Tools*, not just how much (GDD §64 "more than bigger numbers").
        // [tuning] 1 Plank + 1 Stone → 2 Tools/s at full staffing (vs the Workshop's 1).
        inputs: [
          { resourceId: PLANKS, ratePerSec: 1 },
          { resourceId: STONE, ratePerSec: 1 },
        ],
        outputs: [{ resourceId: TOOLS, ratePerSec: 2 }],
      },
      { kind: 'workforce', capacity: FACTORY_SLOTS },
    ],
    // Like the Workshop it wants the rock region (D11 reused).
    adjacencyBonuses: [{ terrain: ROCK, percentPerTile: 0.1 }],
    // Town-era zoning (D27): the heaviest industry in the game — the strongest supply pull and
    // the strongest nuisance, so siting the Foundry is the sharpest layout decision available.
    neighborBonuses: [
      zoning(SAWMILL, SUPPLY_PROXIMITY),
      zoning(QUARRY, SUPPLY_PROXIMITY),
      zoning(HOUSE, NUISANCE_PER_HOUSE),
    ],
    // Gated behind a technology (M9, D16 extension): the tech tree's `techUnlocked` requirement
    // is the exact same generic predicate as every other gate — the tech tree *reuses* the
    // unlock system rather than replacing it. This building is the effect of the
    // `advanced_engineering` node (the inverse of that node's "unlock" listing).
    requires: [{ kind: 'techUnlocked', techId: ADVANCED_ENGINEERING }],
  },
]
