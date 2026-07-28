// Placement system public surface (§3.5). Board ops + spatial-undo, terrain
// adjacency (the first modifier source), map generation, and placement validity —
// the narrow API the pipeline, selectors, and UI consume. Everyone else observes
// via events; nobody reaches into internals.

export {
  canPlace,
  canMove,
  placeBuilding,
  moveBuilding,
  removeBuilding,
  undoSpatial,
  type Placeability,
  type PlacementResult,
} from './placement'
export { adjacencyModifiers, countAdjacentTerrain, ADJACENCY_MODIFIER_TYPE } from './adjacency'
export { marketModifiers, serviceAuraOf, MARKET_MODIFIER_TYPE } from './market'
export { zoningModifiers, ZONING_MODIFIER_TYPE } from './zoning'
export { generateMap, terrainAt, BOARD_WIDTH, BOARD_HEIGHT } from './mapGen'
export {
  EXPANSION_STEP,
  MAX_BOARD_SIZE,
  landExpansionCost,
  canExpandLand,
  expandLand,
  growMap,
} from './land'
