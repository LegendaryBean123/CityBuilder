// Terrain definitions (data, no logic — D6). M2's board is grass you build on plus
// three natural features you build *around*: forest (the Lumber Camp's adjacency
// bonus), rock nodes (the future Quarry's, M3), and a water edge (an unbuildable
// border that shapes the map). Adding a biome later is a data edit here.

import type { TerrainDef } from '../../types/content'

export const GRASS = 'grass'
export const FOREST = 'forest'
export const ROCK = 'rock'
export const WATER = 'water'

export const terrain: ReadonlyArray<TerrainDef> = [
  { id: GRASS, name: 'Grass', buildable: true },
  // Natural features: not buildable — their value is being *adjacent* to them.
  { id: FOREST, name: 'Forest', buildable: false },
  { id: ROCK, name: 'Rock', buildable: false },
  { id: WATER, name: 'Water', buildable: false },
]
