// A CityState factory for tests (added in M10).
//
// Why it exists: every milestone that adds a field to `CityState` — M8's `stats`, M9's
// `research`, M10's `era` — used to break a dozen hand-written fixture literals at once, purely
// because each test spelled out the sim's bookkeeping slots (`growth`, `nextEntityId`, `undo`,
// `rng`, …) that it did not care about. That churn is not a design signal about the state tree;
// it is a missing test seam. `makeCity` supplies every default and lets a test name only the
// slice under examination, so the *next* additive field is a one-line edit here.
//
// Deliberately a test-only helper (not shipped substrate): production code builds its city
// through `createInitialCity`, which owns the real starting values.

import type { CityState, GameState } from '../types/state'
import type { ContentRegistry } from '../engine/registry/registry'
import { emptyStats } from '../systems/stats'
import { emptyResearch } from '../systems/tech'
import { startingEra } from '../systems/eras'
import { GRASS } from '../content'

/** An all-grass board of the given size — the neutral backdrop most unit tests want. */
export function grassMap(width: number, height: number): CityState['map'] {
  return { width, height, tiles: Array.from({ length: width * height }, () => GRASS) }
}

/**
 * A minimal, well-formed city with every bookkeeping slot defaulted. Pass only what the test is
 * actually about. The `registry` is needed for the starting era (it lives in content, not state);
 * pass one, or omit it for a city pinned to the empty era — which reads as "before every
 * `eraAtLeast` gate", the right default for tests that predate eras entirely.
 */
export function makeCity(
  overrides: Partial<CityState> = {},
  registry?: ContentRegistry,
): CityState {
  return {
    map: grassMap(3, 3),
    resources: {},
    entities: [],
    inventory: {},
    population: 0,
    growth: 0,
    nextEntityId: 1,
    undo: [],
    rng: { seed: 1, cursor: 0 },
    research: emptyResearch(),
    era: registry ? startingEra(registry) : { currentId: '' },
    stats: emptyStats(),
    ...overrides,
  }
}

/**
 * Pin a run to an era, bypassing the Advancement Project (M10). Scaffolding for suites that are
 * about something *else* — chains, research, zoning — and merely need the era-gated content to be
 * visible. The gate itself is exercised for real, through the intent and the statistics it reads,
 * in `systems/eras` and the M10 acceptance suite; nothing here weakens that.
 */
export function inEra(state: GameState, eraId: string): GameState {
  return {
    ...state,
    world: { ...state.world, city: { ...state.world.city, era: { currentId: eraId } } },
  }
}
