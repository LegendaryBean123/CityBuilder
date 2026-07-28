// Technology definitions (data, no logic — D6, M9). The research DAG is a content artifact:
// each node's prerequisites are `techUnlocked` requirements (the edges), its cost is RP, and
// its effect is either a modifier-stack push (`modifiers`) or — for a pure unlock node — the
// inverse of a building's `requires: [{techUnlocked}]` gate. Nothing here is engine logic;
// adding a technology is a data edit in this file (plus, for a modifier node, at most a new
// TechModifierTarget kind if the effect is genuinely novel).
//
// The M9 tree is intentionally small but demonstrates the whole architecture (GDD "ship a
// small branch set, expand in M15 — quality over quantity"):
//   • two branches — Industry and Science — as a real DAG, not a line;
//   • modifier nodes (improved_tools, scientific_method, the fork) and an unlock node
//     (advanced_engineering → the Foundry);
//   • ONE genuine mutually-exclusive keystone fork (Mechanization ⟷ Craftsmanship) whose two
//     sides push the economy in different directions — refined throughput vs raw abundance —
//     as balanced sidegrades (GDD §65/§68), guarding against F4's "illusory choice";
//   • a cross-branch synergy node (advanced_engineering needs a prereq from *each* branch),
//     making the graph a web (GDD §66).

import type { Requirement, TechDef } from '../../types/content'
import { WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH } from '../resources'
import { TOWN } from '../eras'

// ── Node ids ─────────────────────────────────────────────────────────────────
export const IMPROVED_TOOLS = 'improved_tools'
export const MECHANIZATION = 'mechanization'
export const CRAFTSMANSHIP = 'craftsmanship'
export const SCIENTIFIC_METHOD = 'scientific_method'
export const ADVANCED_ENGINEERING = 'advanced_engineering'

/** The one keystone fork's group key (GDD §65): pick Mechanization *or* Craftsmanship, not both. */
export const INDUSTRIAL_DOCTRINE = 'industrial_doctrine'

// [tuning] RP costs rise with tier so the tree unfolds under RP scarcity (GDD §61). A Research
// Lab makes ~1 RP/s, so these are ~20–60s of devoted research each — enough that "what to
// research first" is a real prioritization decision without being a grind.
const COST_IMPROVED_TOOLS = 20
const COST_SCIENTIFIC_METHOD = 25
const COST_FORK = 45
const COST_ADVANCED_ENGINEERING = 60

/**
 * Research is the Town era's reveal (M10): the tree's *root* nodes carry an era gate, and every
 * deeper node inherits it transitively through its `techUnlocked` prerequisites — so one gate per
 * lane opens the whole branch, and a future era-4 branch is gated the same way with no new
 * mechanism. `tier` on each def has been the reserved seam for this since M9; the gate is an
 * ordinary Requirement, so the tech system needed no change at all to become era-aware.
 */
const REQUIRES_TOWN: Requirement = { kind: 'eraAtLeast', eraId: TOWN }

export const technologies: ReadonlyArray<TechDef> = [
  // ── Industry branch ─────────────────────────────────────────────────────────
  {
    id: IMPROVED_TOOLS,
    name: 'Improved Toolmaking',
    description: '+15% Tool production.',
    branch: 'industry',
    tier: 1,
    cost: { [RESEARCH]: COST_IMPROVED_TOOLS },
    // Root of the Industry lane: no tech prerequisite, only the era gate that opens research.
    requires: [REQUIRES_TOWN],
    modifiers: [{ percent: 0.15, target: { kind: 'producesResource', resourceId: TOOLS } }],
  },
  {
    id: MECHANIZATION,
    name: 'Mechanization',
    description: '+30% Planks and Tools production. Commits you to an industrial economy.',
    branch: 'industry',
    tier: 2,
    cost: { [RESEARCH]: COST_FORK },
    requires: [{ kind: 'techUnlocked', techId: IMPROVED_TOOLS }],
    // The keystone fork (GDD §65): lean into refined throughput — refineries run harder.
    exclusiveGroup: INDUSTRIAL_DOCTRINE,
    modifiers: [
      { percent: 0.3, target: { kind: 'producesResource', resourceId: PLANKS } },
      { percent: 0.3, target: { kind: 'producesResource', resourceId: TOOLS } },
    ],
  },
  {
    id: CRAFTSMANSHIP,
    name: 'Craftsmanship',
    description: '+25% Wood, Food, and Stone production. Commits you to a raw-materials economy.',
    branch: 'industry',
    tier: 2,
    cost: { [RESEARCH]: COST_FORK },
    requires: [{ kind: 'techUnlocked', techId: IMPROVED_TOOLS }],
    // The other side of the fork: lean into raw abundance — extractors pour out materials.
    exclusiveGroup: INDUSTRIAL_DOCTRINE,
    modifiers: [
      { percent: 0.25, target: { kind: 'producesResource', resourceId: WOOD } },
      { percent: 0.25, target: { kind: 'producesResource', resourceId: FOOD } },
      { percent: 0.25, target: { kind: 'producesResource', resourceId: STONE } },
    ],
  },

  // ── Science branch ──────────────────────────────────────────────────────────
  {
    id: SCIENTIFIC_METHOD,
    name: 'Scientific Method',
    description: '+25% Research production. Research about research.',
    branch: 'science',
    tier: 1,
    cost: { [RESEARCH]: COST_SCIENTIFIC_METHOD },
    // Root of the Science lane; compounds RP so the rest of the tree comes faster.
    requires: [REQUIRES_TOWN],
    modifiers: [{ percent: 0.25, target: { kind: 'producesResource', resourceId: RESEARCH } }],
  },
  {
    id: ADVANCED_ENGINEERING,
    name: 'Advanced Engineering',
    description: 'Unlocks the Foundry — a high-yield Tools factory.',
    branch: 'science',
    tier: 2,
    cost: { [RESEARCH]: COST_ADVANCED_ENGINEERING },
    // Cross-branch synergy (GDD §66): needs a prerequisite from *each* branch, so the graph is
    // a web, not two parallel lines. A pure unlock node — its effect is the Foundry, whose
    // def gates on this tech (the inverse edge). Reachable regardless of the fork choice.
    requires: [
      { kind: 'techUnlocked', techId: SCIENTIFIC_METHOD },
      { kind: 'techUnlocked', techId: IMPROVED_TOOLS },
    ],
  },
]
