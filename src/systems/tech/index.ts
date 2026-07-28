// Technology system (M9, §3.9) — the narrow public surface the pipeline (the research intent),
// production (the modifier source), persistence (hydration), selectors, and the tree UI import
// from. Effects reach the game through existing seams: modifier nodes via `techModifiers`
// (a `type:'tech'` modifier source), unlock nodes via each building's `techUnlocked` requirement
// gate (D16). Adding a technology is a data edit in `content/tech`, not code here.

export {
  emptyResearch,
  hydrateResearch,
  isTechUnlocked,
  exclusiveSiblingUnlocked,
  techAvailability,
  researchTech,
  type TechAvailability,
  type ResearchResult,
} from './tech'
export { techModifiers, TECH_MODIFIER_TYPE } from './techModifiers'
export {
  techTreeView,
  unlockedTechIds,
  techDepth,
  techDepthInBranch,
  type TechNodeView,
} from './queries'
