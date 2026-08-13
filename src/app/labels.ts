// Content-label helpers shared by the window roots (M11). Turning a string id into the name
// the player reads is a registry lookup, and the frame plus all three windows need it, so it
// lives in one place rather than being re-declared per window.
//
// Presentation only: these format *content* (D6 — a name comes from the definition, never a
// hardcoded branch) and hold no game logic.

import { registry } from '../state/runtime'

/** A resource's display name, falling back to its id if content is missing. */
export const resourceName = (id: string): string => registry.findResource(id)?.name ?? id

/** A building's display name, falling back to its id. */
export const buildingName = (id: string): string => registry.findBuilding(id)?.name ?? id

/** A cost basket as "25 Wood, 10 Stone" — content-agnostic, so new resources need no edit. */
export const formatCost = (cost: Readonly<Record<string, number>>): string =>
  Object.entries(cost)
    .map(([id, amount]) => `${amount} ${resourceName(id)}`)
    .join(', ')
