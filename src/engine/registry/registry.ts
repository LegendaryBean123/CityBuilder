// Content Registry (§3.1): loads and serves content definitions by string ID,
// and validates that every cross-reference resolves. It is generic substrate —
// the catalog is *passed in* from `content/`, so the engine holds no game data
// and the registry can serve mod-supplied content unchanged later.
//
// Validation (§12.7) fails loudly at startup/test rather than mid-play: a recipe
// referencing a resource that doesn't exist is a data bug, and types alone can't
// catch a bad string ID.

import type {
  BuildingDef,
  ContentCatalog,
  EraDef,
  Requirement,
  ResourceDef,
  TechDef,
  TerrainDef,
} from '../../types/content'

export interface ContentRegistry {
  getResource(id: string): ResourceDef
  getBuilding(id: string): BuildingDef
  getTerrain(id: string): TerrainDef
  getTech(id: string): TechDef
  getEra(id: string): EraDef
  findResource(id: string): ResourceDef | undefined
  findBuilding(id: string): BuildingDef | undefined
  findTerrain(id: string): TerrainDef | undefined
  findTech(id: string): TechDef | undefined
  findEra(id: string): EraDef | undefined
  allResources(): ReadonlyArray<ResourceDef>
  allBuildings(): ReadonlyArray<BuildingDef>
  allTerrain(): ReadonlyArray<TerrainDef>
  allTech(): ReadonlyArray<TechDef>
  /** The era ladder in ascending `order` — the canonical progression sequence (M10). */
  allEras(): ReadonlyArray<EraDef>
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

  const techs = new Map<string, TechDef>()
  for (const def of catalog.technologies ?? []) {
    if (techs.has(def.id)) {
      throw new ContentValidationError(`Duplicate technology id: "${def.id}"`)
    }
    techs.set(def.id, def)
  }

  const eras = new Map<string, EraDef>()
  for (const def of catalog.eras ?? []) {
    if (eras.has(def.id)) {
      throw new ContentValidationError(`Duplicate era id: "${def.id}"`)
    }
    eras.set(def.id, def)
  }

  // One generic requirement-reference check for buildings, tech nodes, zoning rules, and era
  // gates (M9/M10): every string ID a Requirement names must resolve. Reusing one function for
  // every owner is what keeps the D16 vocabulary a single source of truth — a `techUnlocked`
  // gate on a building, a DAG edge on a tech node, and an `eraAtLeast` gate on a zoning rule are
  // all validated identically.
  const checkRequirement = (req: Requirement, owner: string): void => {
    if (req.kind === 'resourceAmount' && !resources.has(req.resourceId)) {
      throw new ContentValidationError(`${owner} requires unknown resource "${req.resourceId}"`)
    }
    if (req.kind === 'buildingCount' && req.defId !== undefined && !buildings.has(req.defId)) {
      throw new ContentValidationError(`${owner} requires unknown building "${req.defId}"`)
    }
    if (req.kind === 'techUnlocked' && !techs.has(req.techId)) {
      throw new ContentValidationError(`${owner} requires unknown technology "${req.techId}"`)
    }
    if (req.kind === 'eraAtLeast' && !eras.has(req.eraId)) {
      throw new ContentValidationError(`${owner} requires unknown era "${req.eraId}"`)
    }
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
    // Building-to-building adjacency (M10): the neighbour it keys on must exist, the rule must
    // actually do something, and its activation gate must resolve — same generic treatment as
    // every other reference, so a typo'd zoning rule fails at load rather than silently never
    // firing (which is the one failure mode a *signed* modifier makes hard to notice in play).
    for (const bonus of building.neighborBonuses ?? []) {
      if (!buildings.has(bonus.defId)) {
        throw new ContentValidationError(
          `Building "${building.id}" has a neighbour rule for unknown building "${bonus.defId}"`,
        )
      }
      if (bonus.percentPerNeighbor === 0) {
        throw new ContentValidationError(
          `Building "${building.id}" has a zero-percent neighbour rule for "${bonus.defId}"`,
        )
      }
      for (const req of bonus.requires ?? []) {
        checkRequirement(req, `Building "${building.id}" neighbour rule "${bonus.defId}"`)
      }
    }
    // Unlock requirements (M4) must reference real content where they name it, so a typo'd
    // resource/def/tech id in a gate fails at startup, not silently mid-play. Now covers the
    // M9 `techUnlocked` kind too, via the shared checker.
    for (const req of building.requires ?? []) {
      checkRequirement(req, `Building "${building.id}"`)
    }
  }

  // Technology validation (M9, §12.7): costs + prereqs + modifier targets must resolve, and the
  // prerequisite graph must be acyclic (it is a *DAG* — a cycle would make a node unreachable).
  for (const tech of techs.values()) {
    for (const resourceId of Object.keys(tech.cost)) {
      if (!resources.has(resourceId)) {
        throw new ContentValidationError(
          `Technology "${tech.id}" costs unknown resource "${resourceId}"`,
        )
      }
    }
    for (const req of tech.requires ?? []) {
      checkRequirement(req, `Technology "${tech.id}"`)
    }
    for (const mod of tech.modifiers ?? []) {
      if (mod.target.kind === 'producesResource' && !resources.has(mod.target.resourceId)) {
        throw new ContentValidationError(
          `Technology "${tech.id}" modifies unknown resource "${mod.target.resourceId}"`,
        )
      }
    }
  }

  // Acyclicity of the tech DAG: follow `techUnlocked` prerequisite edges with a DFS and reject
  // any cycle. A cycle is a content bug that would make a whole fork of the tree unreachable
  // (each node forever waiting on the other) — caught at load, never mid-play.
  const techPrereqs = (id: string): string[] =>
    (techs.get(id)?.requires ?? [])
      .filter((r): r is Extract<Requirement, { kind: 'techUnlocked' }> => r.kind === 'techUnlocked')
      .map((r) => r.techId)
  const VISITING = 1
  const DONE = 2
  const marks = new Map<string, number>()
  const visit = (id: string, path: string[]): void => {
    const mark = marks.get(id)
    if (mark === DONE) return
    if (mark === VISITING) {
      throw new ContentValidationError(
        `Technology prerequisite cycle detected: ${[...path, id].join(' → ')}`,
      )
    }
    marks.set(id, VISITING)
    for (const prereq of techPrereqs(id)) visit(prereq, [...path, id])
    marks.set(id, DONE)
  }
  for (const id of techs.keys()) visit(id, [])

  // Era validation (M10, §12.7): the ladder must be a well-formed ordered sequence with exactly
  // one entrance, and every advancement gate must reference real content. These checks exist
  // because an era ladder is the one content kind whose *shape* (not just its references) can be
  // wrong in a way that softlocks a run — two starting eras, a duplicate rank, or an
  // any-N-of-M gate asking for more conditions than it lists.
  const orders = new Map<number, string>()
  let startingEras = 0
  for (const era of eras.values()) {
    const clash = orders.get(era.order)
    if (clash !== undefined) {
      throw new ContentValidationError(
        `Eras "${clash}" and "${era.id}" share order ${era.order} — the ladder must be totally ordered`,
      )
    }
    orders.set(era.order, era.id)

    if (!era.advancement) {
      startingEras += 1
      continue
    }
    for (const resourceId of Object.keys(era.advancement.cost)) {
      if (!resources.has(resourceId)) {
        throw new ContentValidationError(`Era "${era.id}" costs unknown resource "${resourceId}"`)
      }
    }
    for (const req of era.advancement.requires ?? []) {
      checkRequirement(req, `Era "${era.id}"`)
    }
    for (const condition of era.advancement.conditions) {
      if (
        (condition.kind === 'totalProduced' || condition.kind === 'totalGathered') &&
        !resources.has(condition.resourceId)
      ) {
        throw new ContentValidationError(
          `Era "${era.id}" has a condition on unknown resource "${condition.resourceId}"`,
        )
      }
      if (condition.min <= 0) {
        throw new ContentValidationError(
          `Era "${era.id}" has a non-positive condition threshold (${condition.min})`,
        )
      }
    }
    const { requireAnyOf, conditions } = era.advancement
    if (requireAnyOf < 1 || requireAnyOf > conditions.length) {
      throw new ContentValidationError(
        `Era "${era.id}" requires ${requireAnyOf} of ${conditions.length} conditions — must be between 1 and the number listed`,
      )
    }
  }
  if (eras.size > 0 && startingEras !== 1) {
    throw new ContentValidationError(
      `Expected exactly one starting era (an era with no advancement); found ${startingEras}`,
    )
  }
  // The starting era must also be the *lowest* — otherwise the run would begin partway up the
  // ladder with earlier eras permanently unreachable.
  const eraLadder = [...eras.values()].sort((a, b) => a.order - b.order)
  if (eraLadder.length > 0 && eraLadder[0].advancement) {
    throw new ContentValidationError(
      `The lowest-order era "${eraLadder[0].id}" has an advancement gate — the starting era must be the first`,
    )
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
    getTech: (id) => mustGet(techs, id, 'technology'),
    getEra: (id) => mustGet(eras, id, 'era'),
    findResource: (id) => resources.get(id),
    findBuilding: (id) => buildings.get(id),
    findTerrain: (id) => terrain.get(id),
    findTech: (id) => techs.get(id),
    findEra: (id) => eras.get(id),
    allResources: () => catalog.resources,
    allBuildings: () => catalog.buildings,
    allTerrain: () => catalog.terrain,
    allTech: () => catalog.technologies ?? [],
    // Sorted once at build time, so every consumer (the gate, the panel, `eraAtLeast`) walks
    // the ladder in the same canonical order without re-sorting.
    allEras: () => eraLadder,
  }
}
