// Content assembly: gathers every data module into one catalog and builds the
// validated registry. This is the one place `content/` meets `engine/` — the
// catalog is data, `createRegistry` is generic substrate. Startup calls
// `buildRegistry()`; a failure here is a data bug, surfaced loudly (§12.7).

import { createRegistry, type ContentRegistry } from '../engine/registry/registry'
import type { ContentCatalog } from '../types/content'
import { buildings } from './buildings'
import { resources } from './resources'
import { terrain } from './terrain'

export const catalog: ContentCatalog = { resources, buildings, terrain }

export function buildRegistry(): ContentRegistry {
  return createRegistry(catalog)
}

export { WOOD, FOOD, STONE, PLANKS, TOOLS } from './resources'
export { LUMBER_CAMP, FARM, HOUSE, QUARRY, MARKET, SAWMILL, WORKSHOP, TOWN_HALL } from './buildings'
export { GRASS, FOREST, ROCK, WATER } from './terrain'
