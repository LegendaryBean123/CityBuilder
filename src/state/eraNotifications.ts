// Era reveals (M10) — a read-only event-bus subscriber (D7) that turns the `eraAdvanced` event
// into the celebratory banner, exactly as `sessionMetrics` turns placement events into counters.
//
// This is the milestone's "EraAdvanced drives UI reveals" requirement done the additive way, and
// it is worth being precise about *why* it's a subscriber rather than a branch in the era system:
// the era transition is complete the moment `CityState.era` changes, and every functional reveal
// (buildings, technologies, zoning rules) is a derived `eraAtLeast` read that needs no
// notification at all. So this subscriber is pure presentation — delete it and the game still
// advances correctly, it just does so quietly. That is the test of a well-placed event.
//
// The next reaction to an era change — an achievement (M16), an era-scoped threat arming (M14), a
// tutorial reveal — is another subscriber here or elsewhere, never an edit to `systems/eras`.
// It touches no game state and is never saved.

import { bus, registry } from './runtime'
import { useUiStore } from './stores/uiStore'

let unsubscribe: (() => void) | null = null

/** Begin announcing era transitions. Idempotent. */
export function startEraNotifications(): void {
  stopEraNotifications()
  unsubscribe = bus.subscribe((event) => {
    if (event.type !== 'eraAdvanced') return
    // Resolve the display name here rather than putting it on the event: the event carries ids
    // (state), the registry owns names (content). Keeps the vocabulary presentation-free.
    const name = registry.findEra(event.toEraId)?.name ?? event.toEraId
    useUiStore.getState().showEraAdvanced(name)
  })
}

export function stopEraNotifications(): void {
  if (unsubscribe !== null) {
    unsubscribe()
    unsubscribe = null
  }
}
