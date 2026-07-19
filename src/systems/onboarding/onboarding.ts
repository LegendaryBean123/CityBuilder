// First-run onboarding (M6) — the smallest possible teacher for the core loop, and
// deliberately *stateless*. Rather than store a tutorial cursor (a saved field, a
// migration, a thing that can desync), the current step is a pure function of the
// city: what you've done tells us what to teach next. Buy → Place → Staff is exactly
// the split the roadmap flags as the thing testers trip on (buy is not place).
//
// Because it's derived, it self-heals (undo a placement and the hint comes back),
// needs no persistence, and vanishes for good once the player has placed and staffed
// their first producer — the moment the loop is demonstrably understood.

import type { CityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import { canAfford } from '../economy/economy'
import { unlockedBuildings } from '../unlocks/unlocks'
import { workforceCapacity } from '../citizens/citizens'

export type OnboardingStep = 'gather' | 'buy' | 'place' | 'staff'

/**
 * The next thing to teach, or null when the buy→place→staff loop is learned. Ordered
 * by where the player is in the loop, read straight from city state:
 *   nothing bought  → afford a building?  buy : gather
 *   bought, unplaced → place
 *   placed, staffable but unstaffed → staff
 *   otherwise (staffed, or nothing staffable placed) → done.
 */
export function onboardingStep(city: CityState, registry: ContentRegistry): OnboardingStep | null {
  if (city.entities.length > 0) {
    const anyStaffable = city.entities.some(
      (e) => workforceCapacity(registry.findBuilding(e.defId)) > 0,
    )
    const anyStaffed = city.entities.some((e) => e.workers > 0)
    return anyStaffable && !anyStaffed ? 'staff' : null
  }

  if (Object.keys(city.inventory).length > 0) return 'place'

  const canBuySomething = unlockedBuildings(city, registry).some((def) => canAfford(city, def.cost))
  return canBuySomething ? 'buy' : 'gather'
}
