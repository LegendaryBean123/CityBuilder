// Composition root for the running game: the singletons that wire the headless
// sim to the app. Built once at module load. The registry is immutable content;
// the tick steps are the game's pipeline; the bus delivers post-tick events.
// Everything above (stores, loop, dispatch, autosave) imports from here so there
// is exactly one sim instance behind the React view.

import { buildRegistry } from '../content'
import { createTickSteps } from '../systems/sim/pipeline'
import { createEventBus } from '../engine/eventBus/eventBus'

// [tuning] Pinned world seed (P2): playtest builds share comparable terrain once
// the M2 generator exists. Arbitrary but fixed for M1.
export const PINNED_SEED = 0x5eed

export const registry = buildRegistry()
export const tickSteps = createTickSteps(registry)
export const bus = createEventBus()
