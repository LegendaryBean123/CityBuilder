// The "what should I do next?" advisor (M4) — the HUD's contextual bottleneck hint.
// It reads the same derived figures the sim and UI already expose (production rates,
// idle citizens, housing, unlocks, board occupancy) and returns the single most
// useful next action, updating dynamically as the state changes. Pure over CityState
// (no React, no time, no randomness), so it is unit-testable as `state → hint` and
// the HUD just renders its `text`.
//
// It is a *read-only* advisor: it never mutates state or dispatches — it only names
// the current binding constraint. The ordered checks below encode the retention loop
// (staff what you have → feed/house them → buy the newly unlocked → place → expand →
// optimize), so following the hint walks the player through Buy More → Expand →
// Rearrange → Unlock.

import type { CityState, EntityState, MapState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { SpatialService } from '../../engine/spatial/spatialService'
import { FOOD, WOOD } from '../../content'
import { consumptionRates, netProductionRates } from '../economy/rates'
import { DECLINE_SECONDS, housingCapacity, idleCitizens, openJobs } from '../citizens/citizens'
import { canAfford } from '../economy/economy'
import { unlockedBuildings } from '../unlocks/unlocks'
import { canExpandLand } from '../placement/land'

export type HintKind =
  | 'cold-start'
  | 'place-inventory'
  | 'assign-idle'
  | 'starving'
  | 'need-jobs'
  | 'need-housing'
  | 'buy-unlocked'
  | 'expand-land'
  | 'buy-more'
  | 'gather-wood'
  | 'optimize'

export interface NextHint {
  readonly kind: HintKind
  readonly text: string
}

// Memo for the empty-tile scan (the D10 identity pattern, like the spatial index and
// productionRates caches). Buildable-tile count is a pure function of `(map, entities)`,
// so it changes only on a placement/expansion op — but `nextHint` runs on every store
// update (every tick) via `selectNextHintText`, and the full-board scan was the M4
// "per-tick recompute" cost here. Keyed on the entities array with a nested map check; a
// hit equals a recompute, and concurrent boards stay isolated via the WeakMap.
interface EmptyTilesCacheEntry {
  readonly map: MapState
  readonly free: number
}
const emptyTilesCache = new WeakMap<ReadonlyArray<EntityState>, EmptyTilesCacheEntry>()

/** Count of empty, buildable tiles left on the board — 0 means "expand or rearrange". */
function buildableEmptyTiles(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): number {
  const cached = emptyTilesCache.get(city.entities)
  if (cached && cached.map === city.map) return cached.free

  const index = spatial.index(city.map, city.entities)
  let free = 0
  for (let y = 0; y < city.map.height; y++) {
    for (let x = 0; x < city.map.width; x++) {
      const terrain = registry.findTerrain(index.terrainAt(x, y) ?? '')
      if (terrain?.buildable && !index.isOccupied(x, y)) free++
    }
  }
  emptyTilesCache.set(city.entities, { map: city.map, free })
  return free
}

/** Total unplaced buildings across all defs. */
function inventoryCount(city: CityState): number {
  let n = 0
  for (const c of Object.values(city.inventory)) n += c
  return n
}

/**
 * The single most useful next action for the current state. The checks are ordered
 * by urgency and by the retention loop; the first that matches wins. Returns a stable
 * `text` (a function of thresholds, not raw per-tick values), so the HUD re-renders
 * only when the *advice* actually changes, not every tick.
 */
export function nextHint(
  city: CityState,
  registry: ContentRegistry,
  spatial: SpatialService,
): NextHint {
  const placed = city.entities.length
  const inInventory = inventoryCount(city)
  const idle = idleCitizens(city)
  const jobs = openJobs(city, registry)
  const housing = housingCapacity(city, registry)

  // Cold start: nothing built and nothing bought — teach the very first move.
  if (placed === 0 && inInventory === 0) {
    return { kind: 'cold-start', text: 'Tap Gather Wood, then buy your first building.' }
  }

  // You already own buildings waiting to go down — placing them is the obvious next act.
  if (inInventory > 0) {
    return {
      kind: 'place-inventory',
      text: `You have ${inInventory} building${inInventory === 1 ? '' : 's'} to place — drop ${
        inInventory === 1 ? 'it' : 'them'
      } on the board.`,
    }
  }

  // Idle citizens with open slots: assigning them is instant, free production.
  if (idle > 0 && jobs > 0) {
    return {
      kind: 'assign-idle',
      text: `${idle} idle citizen${idle === 1 ? '' : 's'} — assign ${
        idle === 1 ? 'it' : 'them'
      } to a building for more output.`,
    }
  }

  // Food trending down with a thin buffer → decline is coming. (No idle worker was
  // available above to just staff a farm, so the fix is more/again-staffed food.)
  const consumption = consumptionRates(city, registry, spatial)[FOOD] ?? 0
  const foodNet = netProductionRates(city, registry, spatial)[FOOD] ?? 0
  const foodAmount = city.resources[FOOD]?.amount ?? 0
  if (foodNet < 0 && foodAmount < consumption * DECLINE_SECONDS) {
    return { kind: 'starving', text: 'Food is running low — build or staff a Farm.' }
  }

  // Idle citizens but nowhere to work — you need more producers.
  if (idle > 0 && jobs === 0) {
    return {
      kind: 'need-jobs',
      text: 'Your citizens are idle with no jobs — buy and place a producer to employ them.',
    }
  }

  // Population has reached its housing ceiling — growth is blocked until you build homes.
  if (housing > 0 && city.population >= housing) {
    return {
      kind: 'need-housing',
      text: 'Population is at its housing cap — build a House so more citizens arrive.',
    }
  }

  // A newly-unlocked building you can afford and don't yet own — celebrate the unlock.
  const unlocked = unlockedBuildings(city, registry)
  const fresh = unlocked.find(
    (def) =>
      canAfford(city, def.cost) &&
      (city.inventory[def.id] ?? 0) === 0 &&
      !city.entities.some((e) => e.defId === def.id),
  )
  if (fresh) {
    return { kind: 'buy-unlocked', text: `${fresh.name} is available — buy one and try it out!` }
  }

  // The board is full — the space brake is biting; expand for room to keep building.
  if (buildableEmptyTiles(city, registry, spatial) === 0 && canExpandLand(city)) {
    return { kind: 'expand-land', text: 'The board is full — expand your land for room to grow.' }
  }

  // You can afford something — keep the buy→place→grow loop turning.
  const affordable = unlocked.find((def) => canAfford(city, def.cost))
  if (affordable) {
    return {
      kind: 'buy-more',
      text: `You can afford a ${affordable.name} — buy it and keep growing.`,
    }
  }

  // Nothing affordable — the constraint is income; produce or gather more Wood.
  const wood = city.resources[WOOD]?.amount ?? 0
  const cheapest = Math.min(...unlocked.map((d) => d.cost[WOOD] ?? Infinity))
  if (Number.isFinite(cheapest) && wood < cheapest) {
    return {
      kind: 'gather-wood',
      text: 'Produce or gather more Wood to afford your next building.',
    }
  }

  // Everything healthy — nudge toward optimisation and the spatial puzzle.
  return {
    kind: 'optimize',
    text: 'Looking good — move producers next to forests or a Market, or expand for more room.',
  }
}
