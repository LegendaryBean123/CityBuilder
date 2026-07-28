// Content assembly: gathers every data module into one catalog and builds the
// validated registry. This is the one place `content/` meets `engine/` — the
// catalog is data, `createRegistry` is generic substrate. Startup calls
// `buildRegistry()`; a failure here is a data bug, surfaced loudly (§12.7).

import { createRegistry, type ContentRegistry } from '../engine/registry/registry'
import type { ContentCatalog } from '../types/content'
import { buildings } from './buildings'
import { resources } from './resources'
import { terrain } from './terrain'
import { technologies } from './tech'
import { eras } from './eras'

export const catalog: ContentCatalog = { resources, buildings, terrain, technologies, eras }

export function buildRegistry(): ContentRegistry {
  return createRegistry(catalog)
}

export { WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH } from './resources'
export {
  LUMBER_CAMP,
  FARM,
  HOUSE,
  QUARRY,
  MARKET,
  SAWMILL,
  WORKSHOP,
  TOWN_HALL,
  RESEARCH_LAB,
  FOUNDRY,
} from './buildings'
export { GRASS, FOREST, ROCK, WATER } from './terrain'
export {
  technologies,
  IMPROVED_TOOLS,
  MECHANIZATION,
  CRAFTSMANSHIP,
  SCIENTIFIC_METHOD,
  ADVANCED_ENGINEERING,
  INDUSTRIAL_DOCTRINE,
} from './tech'
export { eras, SETTLEMENT, VILLAGE, TOWN } from './eras'
