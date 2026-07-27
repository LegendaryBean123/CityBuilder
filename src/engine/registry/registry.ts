// Content Registry (§3.1): loads and serves content definitions by string ID,
// and validates that every cross-reference resolves. It is generic substrate —
// the catalog is *passed in* from `content/`, so the engine holds no game data
// and the registry can serve mod-supplied content unchanged later.
//
// Validation (§12.7) fails loudly at startup/test rather than mid-play: a recipe
// referencing a resource that doesn't exist is a data bug, and types alone can't
// catch a bad string ID.

import type { BuildingDef, ContentCatalog, ResourceDef, TerrainDef } from '../../types/content'

export interface ContentRegistry {
  getResource(id: string): ResourceDef
  getBuilding(id: string): BuildingDef
  getTerrain(id: string): TerrainDef
  findResource(id: string): ResourceDef | undefined
  findBuilding(id: string): BuildingDef | undefined
  findTerrain(id: string): TerrainDef | undefined
  allResources(): ReadonlyArray<ResourceDef>
  allBuildings(): ReadonlyArray<BuildingDef>
  allTerrain(): ReadonlyArray<TerrainDef>
}

export class ContentValidationError extends Error {}

/**
 * Build a registry from a catalog, validating all references. Throws
 * ContentValidationError on the first problem found (duplicate IDs, or a building
 * referencing a resource that doesn't exist).
 */
export function createRegistry(catalog: ContentCatalog): ContentRegistry {
  const resources = new Map<string, ResourceDef>()
  for (const def of catalog.resources) {
    if (resources.has(def.id)) {
      throw new ContentValidationError(`Duplicate resource id: "${def.id}"`)
    }
    resources.set(def.id, def)
  }

  const terrain = new Map<string, TerrainDef>()
  for (const def of catalog.terrain) {
    if (terrain.has(def.id)) {
      throw new ContentValidationError(`Duplicate terrain id: "${def.id}"`)
    }
    terrain.set(def.id, def)
  }

  const buildings = new Map<string, BuildingDef>()
  for (const def of catalog.buildings) {
    if (buildings.has(def.id)) {
      throw new ContentValidationError(`Duplicate building id: "${def.id}"`)
    }
    buildings.set(def.id, def)
  }

  // Cross-reference validation: every cost + every producer output must name a
  // resource that actually exists, and every adjacency rule a terrain that does.
  for (const building of buildings.values()) {
    for (const resourceId of Object.keys(building.cost)) {
      if (!resources.has(resourceId)) {
        throw new ContentValidationError(
          `Building "${building.id}" costs unknown resource "${resourceId}"`,
        )
      }
    }
    for (const component of building.components) {
      if (component.kind === 'producer') {
        // Every recipe reference (M7) must resolve — inputs *and* outputs. This is the
        // same generic "all string-ID references resolve" guard the registry already
        // runs for outputs, costs, adjacency terrain, and requirement resources; recipe
        // inputs are simply another reference kind it must cover. Not a chain-specific
        // rule (no `if (id === 'sawmill')`) — completing the reference check so a typo'd
        // input id fails loudly at load (§12.7) instead of silently starving forever.
        for (const input of component.inputs ?? []) {
          if (!resources.has(input.resourceId)) {
            throw new ContentValidationError(
              `Building "${building.id}" consumes unknown resource "${input.resourceId}"`,
            )
          }
        }
        for (const output of component.outputs) {
          if (!resources.has(output.resourceId)) {
            throw new ContentValidationError(
              `Building "${building.id}" produces unknown resource "${output.resourceId}"`,
            )
          }
        }
      }
      // Workforce/housing capacities must be positive — a 0 slot is a data bug and
      // would make staffing (workers/capacity) or housing meaningless.
      if (
        (component.kind === 'workforce' || component.kind === 'housing') &&
        component.capacity <= 0
      ) {
        throw new ContentValidationError(
          `Building "${building.id}" has a ${component.kind} component with non-positive capacity`,
        )
      }
      // A service aura (M4) must reach at least one ring and grant a non-zero bonus —
      // a radius/percent of 0 is a data bug that would make the aura inert.
      if (component.kind === 'service_aura' && (component.radius < 1 || component.percent === 0)) {
        throw new ContentValidationError(
          `Building "${building.id}" has a service_aura with non-positive radius or zero percent`,
        )
      }
    }
    for (const bonus of building.adjacencyBonuses ?? []) {
      if (!terrain.has(bonus.terrain)) {
        throw new ContentValidationError(
          `Building "${building.id}" references unknown terrain "${bonus.terrain}"`,
        )
      }
    }
    // Unlock requirements (M4) must reference real content where they name it, so a
    // typo'd resource/def id in a gate fails at startup, not silently mid-play.
    for (const req of building.requires ?? []) {
      if (req.kind === 'resourceAmount' && !resources.has(req.resourceId)) {
        throw new ContentValidationError(
          `Building "${building.id}" requires unknown resource "${req.resourceId}"`,
        )
      }
      if (req.kind === 'buildingCount' && req.defId !== undefined && !buildings.has(req.defId)) {
        throw new ContentValidationError(
          `Building "${building.id}" requires unknown building "${req.defId}"`,
        )
      }
    }
  }

  const mustGet = <T>(map: Map<string, T>, id: string, kind: string): T => {
    const def = map.get(id)
    if (!def) throw new ContentValidationError(`Unknown ${kind} id: "${id}"`)
    return def
  }

  return {
    getResource: (id) => mustGet(resources, id, 'resource'),
    getBuilding: (id) => mustGet(buildings, id, 'building'),
    getTerrain: (id) => mustGet(terrain, id, 'terrain'),
    findResource: (id) => resources.get(id),
    findBuilding: (id) => buildings.get(id),
    findTerrain: (id) => terrain.get(id),
    allResources: () => catalog.resources,
    allBuildings: () => catalog.buildings,
    allTerrain: () => catalog.terrain,
  }
}
