// Save schema, versioning, and tolerant loading (§8.3–§8.4). Every save carries a
// schema version. Loading is tolerant: unknown fields are ignored, missing ones
// are defaulted (from the catalog + initial-state factory). Most additive
// changes therefore need no migration. Genuinely breaking changes get a
// migration step in the chain below — empty for v1 (there's nothing to migrate
// from yet), but the seam exists so it's never a retrofit.

import type { ContentRegistry } from '../../engine/registry/registry'
import type { CityState, GameState, ResourceLedger } from '../../types/state'
import { createInitialCity } from '../../systems/sim/pipeline'
import { createRngState } from '../../engine/rng/rng'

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
  const parsed = JSON.parse(raw) as { version?: number; savedAt?: number; state?: unknown }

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

/**
 * Rebuild a well-formed GameState from possibly-partial saved data: fill missing
 * fields with defaults, ensure every catalog resource has a ledger row (missing →
 * 0 at its cap), and preserve saved balances/entities/RNG. This is what makes
 * "ignore unknown, default missing" concrete.
 */
export function hydrateState(
  data: unknown,
  registry: ContentRegistry,
  fallbackSeed: number,
): GameState {
  const raw = (data ?? {}) as Partial<GameState> & { world?: { city?: Partial<CityState> } }
  const savedCity: Partial<CityState> = raw.world?.city ?? {}

  const defaults = createInitialCity(registry, fallbackSeed)

  // Start from a fresh ledger (so newly-added resources appear) and overlay saved amounts.
  const ledger: Record<string, { amount: number; cap: number }> = {}
  for (const def of registry.allResources()) {
    const saved = (savedCity.resources as ResourceLedger | undefined)?.[def.id]
    ledger[def.id] = {
      amount: typeof saved?.amount === 'number' ? saved.amount : 0,
      cap: typeof saved?.cap === 'number' ? saved.cap : def.baseCap,
    }
  }

  const city: CityState = {
    resources: ledger,
    entities: Array.isArray(savedCity.entities) ? savedCity.entities : defaults.entities,
    nextEntityId:
      typeof savedCity.nextEntityId === 'number' ? savedCity.nextEntityId : defaults.nextEntityId,
    rng:
      savedCity.rng && typeof savedCity.rng.seed === 'number'
        ? { seed: savedCity.rng.seed >>> 0, cursor: savedCity.rng.cursor ?? 0 }
        : createRngState(fallbackSeed),
  }

  return {
    tick: typeof raw.tick === 'number' ? raw.tick : 0,
    meta: { settings: {} },
    world: { city },
  }
}
