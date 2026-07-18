// Save/load orchestration (§8.2, §8.5): write the current game to storage with a
// single rolling backup, and load it back tolerantly, falling back to the backup
// if the main slot is corrupt. Single save slot for M1 (MVP: "single slot").

import type { ContentRegistry } from '../engine/registry/registry'
import type { GameState } from '../types/state'
import type { StorageAdapter } from './storage/adapter'
import { deserialize, serialize, type SaveFile } from './schema/save'

const MAIN_KEY = 'save'
const BACKUP_KEY = 'save.backup'

/**
 * A stored slot is worth keeping as the backup only if it's structurally a save
 * (JSON-parseable object). This gate is what keeps the backup invariant — "backup
 * always holds a recoverable save" — even when the main slot is corrupt: a truncated
 * or garbage main is *not* rotated over a good backup. (Full validity is checked on
 * load via `deserialize`; here we only need "don't overwrite good with junk".)
 */
function isRotatableSave(raw: string): boolean {
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null
  } catch {
    return false
  }
}

/**
 * Persist `state`. Before overwriting, the previous main save is rotated into the
 * backup slot, so a corrupt write can never destroy the last good save — but only
 * if that previous main is itself a rotatable save, so recovering from backup and
 * re-saving never clobbers the good backup with the corrupt main it just skipped.
 * `savedAt` defaults to now (persistence may read wall-clock — it is not the sim).
 */
export async function saveGame(
  adapter: StorageAdapter,
  state: GameState,
  savedAt: number = Date.now(),
): Promise<void> {
  const previous = await adapter.read(MAIN_KEY)
  if (previous !== null && isRotatableSave(previous)) {
    await adapter.write(BACKUP_KEY, previous)
  }
  await adapter.write(MAIN_KEY, serialize(state, savedAt))
}

/**
 * Delete the saved game entirely (both the main slot and its backup), so the next
 * load starts fresh. Used by a player-initiated restart. Idempotent — removing a
 * slot that isn't there is a no-op.
 */
export async function clearSave(adapter: StorageAdapter): Promise<void> {
  await adapter.remove(MAIN_KEY)
  await adapter.remove(BACKUP_KEY)
}

/**
 * Load the saved game, or null if there is none. Tries the main slot first; if
 * it fails to parse, recovers from the backup. Returns null only when neither
 * slot holds a loadable save.
 */
export async function loadGame(
  adapter: StorageAdapter,
  registry: ContentRegistry,
  fallbackSeed: number,
): Promise<SaveFile | null> {
  for (const key of [MAIN_KEY, BACKUP_KEY]) {
    const raw = await adapter.read(key)
    if (raw === null) continue
    try {
      return deserialize(raw, registry, fallbackSeed)
    } catch {
      // Corrupt slot — try the next one.
    }
  }
  return null
}
