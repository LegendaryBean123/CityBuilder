// Staffing as a modifier source (M3, P1) — the labour analogue of terrain adjacency
// (D11). A building's production scales *linearly to its worker cap*: 0/2 → 0%,
// 1/2 → 50%, 2/2 → 100%. Rather than special-case this in the production formula,
// it arrives as one `type:'staffing'` percent modifier of value `workers/cap − 1`,
// so `applyModifiers` (D4) yields `base × (workers/cap)` and it composes *across*
// types with adjacency: base × (1 + adjacency%) × (workers/cap). An unstaffed
// producer emits −100% → output 0; a full one emits 0% → its rated output.
//
// A building with no workforce component gets no staffing modifier (it runs at base,
// always on). No `if (id === …)` anywhere — the rule reads the def's workforce data.

import type { EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { Modifier } from '../../engine/modifiers/modifierStack'
import { workforceCapacity } from './citizens'

export const STAFFING_MODIFIER_TYPE = 'staffing'

/**
 * The staffing modifier for one placed entity, from its def's workforce capacity
 * and its assigned `workers`. Empty when the building has no workforce component
 * (runs at base rate). One `percent` modifier tagged `type:'staffing'` so it sums
 * within its type and multiplies across types (D4) — the same value drives the
 * effective rate and the legibility breakdown ("staffing 1/2 → −50%").
 */
export function staffingModifiers(entity: EntityState, registry: ContentRegistry): Modifier[] {
  const capacity = workforceCapacity(registry.findBuilding(entity.defId))
  if (capacity <= 0) return []

  const effectiveness = entity.workers / capacity // 0..1 (workers is clamped ≤ capacity)
  return [
    {
      type: STAFFING_MODIFIER_TYPE,
      op: 'percent',
      value: effectiveness - 1, // 0 workers → −1 (×0); full → 0 (×1)
      source: STAFFING_MODIFIER_TYPE,
    },
  ]
}
