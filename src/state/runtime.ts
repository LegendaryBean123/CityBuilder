// Composition root for the running game: the singletons that wire the headless
// sim to the app. Built once at module load. The registry is immutable content;
// the tick steps are the game's pipeline; the bus delivers post-tick events.
// Everything above (stores, loop, dispatch, autosave) imports from here so there
// is exactly one sim instance behind the React view.

import { buildRegistry } from '../content'
import { createTickSteps } from '../systems/sim/pipeline'
import { createEventBus } from '../engine/eventBus/eventBus'
import { createSpatialService } from '../engine/spatial/spatialService'

// [tuning] Pinned world seed (P2): playtest builds share comparable terrain from
// the M2 generator. Arbitrary but fixed.
export const PINNED_SEED = 0x5eed

export const registry = buildRegistry()
// One spatial service for the running game: its identity-keyed cache turns
// structural sharing (D2) into spatial-query invalidation — rebuilt only when a
// placement changes the board, never per tick (§3.5 perf warning).
export const spatial = createSpatialService()
export const tickSteps = createTickSteps(registry, spatial)
export const bus = createEventBus()
