// gameStore (§5.1): the sim-backed store holding the canonical, serializable game
// state — the single source of truth and the thing that gets saved. It is a plain
// container; the *only* writers are the tick loop, the intent dispatcher, and
// init/load (all in `state/`). Components never mutate it directly — they read via
// selectors and write via dispatched intents.

import { create } from 'zustand'
import type { GameState } from '../../types/state'
import { createInitialState } from '../../systems/sim/pipeline'
import { PINNED_SEED, registry } from '../runtime'

export interface GameStoreState {
  readonly game: GameState
}

export const useGameStore = create<GameStoreState>(() => ({
  // Seeded so the store is usable before async init/load resolves; init() may
  // replace it with a loaded (and offline-caught-up) game.
  game: createInitialState(registry, PINNED_SEED),
}))

/** Replace the whole game (used by init/load/offline). State-layer only. */
export function setGame(game: GameState): void {
  useGameStore.setState({ game })
}
