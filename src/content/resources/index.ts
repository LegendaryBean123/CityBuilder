// Resource definitions (data, no logic — D6). M1 shipped only Wood, the cold-start
// currency; M3 adds Food (the citizen sink) and Stone (the Quarry's output); M7 adds
// the first *refined* resources — Planks (milled from Wood) and Tools (a multi-input
// good, forged from Planks + Stone). Adding a resource — raw or refined — is a data
// edit here, never an engine change: nothing distinguishes a refined resource in code,
// only its role in recipes (content/buildings) does.

import type { ResourceDef } from '../../types/content'

export const WOOD = 'wood'
export const FOOD = 'food'
export const STONE = 'stone'
export const PLANKS = 'planks'
export const TOOLS = 'tools'
export const RESEARCH = 'research'

export const resources: ReadonlyArray<ResourceDef> = [
  {
    id: WOOD,
    name: 'Wood',
    // [tuning] Generous cap so the M1 spine doesn't overflow before the grid
    // (M2) and land-expansion pressure exist. Overflow above this is wasted.
    baseCap: 1000,
  },
  {
    id: FOOD,
    name: 'Food',
    // [tuning] Food is a *flow* resource — citizens drain it continuously (M3).
    // A modest cap so a food surplus is a real, spendable buffer, not infinite.
    baseCap: 500,
  },
  {
    id: STONE,
    name: 'Stone',
    // [tuning] Stone is a construction input (Quarry output); same cap as Wood.
    baseCap: 1000,
  },
  {
    id: PLANKS,
    // [tuning] Refined tier-2 good: the Sawmill mills Wood into Planks. A smaller cap
    // than Wood — Planks are meant to *flow* into buildings/Tools, not be hoarded.
    name: 'Planks',
    baseCap: 500,
  },
  {
    id: TOOLS,
    // [tuning] Refined tier-3 good: the Workshop forges Planks + Stone into Tools, the
    // capstone the higher-tier building (Town Hall) is bought with. Smallest cap —
    // Tools are precious, spent on big builds, not stockpiled endlessly.
    name: 'Tools',
    baseCap: 300,
  },
  {
    id: RESEARCH,
    // Research Points (M9): produced by the Research Lab (consumes Tools + labor) and spent on
    // technology nodes. Modelled as a normal resource so it reuses the ledger, production, and
    // economy — the GDD's "flow, don't hoard" intent is approximated by a modest cap here
    // rather than an auto-spend queue (deferred). [tuning] cap sized to hold a few nodes' worth.
    name: 'Research',
    baseCap: 200,
  },
]
