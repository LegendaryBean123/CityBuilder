// Save schema, versioning, and tolerant loading (§8.3–§8.4). Every save carries a
// schema version. Loading is tolerant: unknown fields are ignored, missing ones
// are defaulted (from the catalog + initial-state factory). Most additive
// changes therefore need no migration. Genuinely breaking changes get a
// migration step in the chain below — empty for v1 (there's nothing to migrate
// from yet), but the seam exists so it's never a retrofit.

import type {
  CityState,
  EntityState,
  GameState,
  Inventory,
  MapState,
  ResourceLedger,
} from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { createInitialCity } from '../../systems/sim/pipeline'
import { generateMap } from '../../systems/placement'
import { inBounds } from '../../engine/spatial/grid'
import { createRngState } from '../../engine/rng/rng'
import { reconcileWorkers, workforceCapacity } from '../../systems/citizens/citizens'
import { hydrateStats } from '../../systems/stats'
import { hydrateResearch } from '../../systems/tech'
import { hydrateEra } from '../../systems/eras'
import { clamp } from '../../utils/math'

/** Bump when the on-disk shape changes in a way tolerant loading can't absorb. */
export const CURRENT_SAVE_VERSION = 1

export interface SaveFile {
  readonly version: number
  /** Wall-clock ms when written (persistence layer stamps this) — drives offline calc. */
  readonly savedAt: number
  readonly state: GameState
}

/**
 * Migration chain: `migrations[n]` upgrades a save from version n to n+1. Each
 * step is a small, independently testable transform. Empty until a breaking
 * change lands.
 */
const migrations: Record<number, (raw: unknown) => unknown> = {}

/** Serialize a game state into a versioned save envelope. */
export function serialize(state: GameState, savedAt: number): string {
  const file: SaveFile = { version: CURRENT_SAVE_VERSION, savedAt, state }
  return JSON.stringify(file)
}

/**
 * Parse + migrate + hydrate a raw save string into a usable SaveFile. Throws if
 * the string isn't valid JSON (caller falls back to a backup). Content-aware:
 * the registry is used to default any resource rows missing from an older save,
 * so adding a resource later doesn't orphan old cities.
 */
export function deserialize(
  raw: string,
  registry: ContentRegistry,
  fallbackSeed: number,
): SaveFile {
  const root: unknown = JSON.parse(raw)

  // Corruption gate: a save envelope is a JSON *object* (or a bare state object).
  // Anything else that still parses — `null`, a number, a string, an array — is a
  // corrupt slot, not an empty/old save. Throwing (rather than tolerantly hydrating
  // `{}` into a fresh city) is what makes the caller fall back to the backup instead
  // of silently discarding recoverable progress.
  if (root === null || typeof root !== 'object' || Array.isArray(root)) {
    throw new Error('save is not a valid object')
  }

  const parsed = root as { version?: number; savedAt?: number; state?: unknown }

  let version = typeof parsed.version === 'number' ? parsed.version : 0
  let stateData: unknown = parsed.state ?? parsed // tolerate a bare state blob

  // Apply migration steps up to the current version (no-op today).
  while (version < CURRENT_SAVE_VERSION && migrations[version]) {
    stateData = migrations[version](stateData)
    version += 1
  }

  return {
    version: CURRENT_SAVE_VERSION,
    savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
    state: hydrateState(stateData, registry, fallbackSeed),
  }
}

/** A saved map is usable only if its dimensions and tile array are self-consistent. */
function isValidMap(m: unknown): m is MapState {
  if (!m || typeof m !== 'object') return false
  const map = m as Partial<MapState>
  return (
    typeof map.width === 'number' &&
    typeof map.height === 'number' &&
    map.width > 0 &&
    map.height > 0 &&
    Array.isArray(map.tiles) &&
    map.tiles.length === map.width * map.height &&
    map.tiles.every((t) => typeof t === 'string')
  )
}

/** True if a saved entity is well-formed and sits on a real, in-bounds tile. */
function isValidEntity(e: unknown, map: MapState, registry: ContentRegistry): e is EntityState {
  if (!e || typeof e !== 'object') return false
  const ent = e as Partial<EntityState>
  return (
    typeof ent.id === 'string' &&
    typeof ent.defId === 'string' &&
    registry.findBuilding(ent.defId) !== undefined &&
    ent.position !== undefined &&
    typeof ent.position.x === 'number' &&
    typeof ent.position.y === 'number' &&
    inBounds(ent.position.x, ent.position.y, map)
  )
}

/**
 * Clamp a saved worker count to the building's actual workforce capacity (M3): an
 * older save (no workers), a corrupt count, or a def whose capacity shrank all
 * default sanely rather than orphaning staffing. Population is reconciled after
 * hydrate so the pool invariant (Σ workers ≤ population) always holds.
 */
function hydrateWorkers(ent: EntityState, registry: ContentRegistry): number {
  const cap = workforceCapacity(registry.findBuilding(ent.defId))
  const saved = typeof ent.workers === 'number' ? Math.floor(ent.workers) : 0
  return clamp(saved, 0, cap)
}

/**
 * Rebuild a well-formed GameState from possibly-partial saved data: fill missing
 * fields with defaults, ensure every catalog resource has a ledger row (missing →
 * 0 at its cap), regenerate the board if it's absent/corrupt, keep only entities
 * that sit on valid tiles (a stray one is refunded to inventory rather than lost),
 * and default the inventory/undo slots. This is "ignore unknown, default missing"
 * made concrete — most additive M2 fields need no migration.
 */
export function hydrateState(
  data: unknown,
  registry: ContentRegistry,
  fallbackSeed: number,
): GameState {
  const raw = (data ?? {}) as Partial<GameState> & { world?: { city?: Partial<CityState> } }
  const savedCity: Partial<CityState> = raw.world?.city ?? {}

  const savedSeed =
    savedCity.rng && typeof savedCity.rng.seed === 'number'
      ? savedCity.rng.seed >>> 0
      : fallbackSeed
  const defaults = createInitialCity(registry, savedSeed)

  // Board: reuse a valid saved map; otherwise regenerate the canonical board for
  // this seed (an older, pre-board save loads onto a fresh map).
  const map: MapState = isValidMap(savedCity.map)
    ? savedCity.map
    : generateMap(defaults.map.width, defaults.map.height, createRngState(savedSeed)).map

  // Start from a fresh ledger (so newly-added resources appear) and overlay saved amounts.
  const ledger: Record<string, { amount: number; cap: number }> = {}
  for (const def of registry.allResources()) {
    const saved = (savedCity.resources as ResourceLedger | undefined)?.[def.id]
    ledger[def.id] = {
      amount: typeof saved?.amount === 'number' ? saved.amount : 0,
      cap: typeof saved?.cap === 'number' ? saved.cap : def.baseCap,
    }
  }

  // Inventory: validated non-negative counts.
  const inventory: Record<string, number> = {}
  const savedInventory = savedCity.inventory as Inventory | undefined
  if (savedInventory && typeof savedInventory === 'object') {
    for (const [defId, count] of Object.entries(savedInventory)) {
      if (registry.findBuilding(defId) && typeof count === 'number' && count > 0) {
        inventory[defId] = count
      }
    }
  }

  // Entities: keep only those on valid tiles; refund any stray one to inventory.
  // Staffing is clamped to the def's capacity (older saves default to 0 workers).
  const entities: EntityState[] = []
  const savedEntities = Array.isArray(savedCity.entities) ? savedCity.entities : []
  for (const e of savedEntities) {
    if (isValidEntity(e, map, registry))
      entities.push({ ...e, workers: hydrateWorkers(e, registry) })
    else if (e && typeof e === 'object' && typeof (e as EntityState).defId === 'string') {
      const defId = (e as EntityState).defId
      if (registry.findBuilding(defId)) inventory[defId] = (inventory[defId] ?? 0) + 1
    }
  }

  // Population (M3): default to the founder count for pre-M3 saves; a saved value
  // is respected. Growth accumulator resets to 0 (a transient mid-progress value).
  const population =
    typeof savedCity.population === 'number' && savedCity.population >= 0
      ? Math.floor(savedCity.population)
      : defaults.population

  const hydrated: CityState = {
    map,
    resources: ledger,
    entities,
    inventory,
    population,
    growth: typeof savedCity.growth === 'number' ? savedCity.growth : 0,
    nextEntityId:
      typeof savedCity.nextEntityId === 'number' ? savedCity.nextEntityId : defaults.nextEntityId,
    // Undo history is part of saved state (D5) and round-trips losslessly for a
    // well-formed save; absent/corrupt → empty. (Only strays refunded above could
    // leave an entry dangling, and those come from pre-board saves that have none.)
    undo: Array.isArray(savedCity.undo) ? savedCity.undo : [],
    rng: { seed: savedSeed, cursor: savedCity.rng?.cursor ?? 0 },
    // Research progress (M9): restored tolerantly; a pre-M9 save has none → nothing unlocked,
    // and any id no longer in the catalog is dropped. Additive, so no migration.
    research: hydrateResearch(savedCity.research, registry),
    // Era progress (M10): restored tolerantly; a pre-M10 save has none → the starting era, and an
    // id that no longer resolves falls back to the start rather than stranding the run. Additive,
    // so `CURRENT_SAVE_VERSION` is unchanged and no migration step is needed.
    era: hydrateEra(savedCity.era, registry),
    // Per-run aggregates (M8): restored tolerantly; a pre-M8 save has none → zeroed. Purely
    // additive, so no migration — this is the "default missing" branch made concrete.
    stats: hydrateStats(savedCity.stats),
  }

  return {
    tick: typeof raw.tick === 'number' ? raw.tick : 0,
    // Lifetime aggregates (M8) live in meta and survive prestige; hydrated the same way.
    meta: { settings: {}, stats: hydrateStats(raw.meta?.stats) },
    // Reconcile so a hydrated city never has more workers assigned than citizens
    // (e.g. a save whose population field was tampered/lowered). Load-time cleanup, not
    // a tick — there is no bus here, so the reconciliation events are intentionally dropped.
    world: { city: reconcileWorkers(hydrated).city },
  }
}
