// Autosave (§8.2): save on meaningful change (debounced) + on a periodic timer +
// on app close. Throttled so rapid actions don't thrash storage, and the worst
// case loss is a few seconds. (Fuller lifecycle hardening — visibilitychange,
// rolling backups beyond one — is M5; this is the M1 floor: reliable enough to
// test retention.)

import { saveGame } from '../persistence/save'
import type { StorageAdapter } from '../persistence/storage/adapter'
import { bus } from './runtime'
import { useGameStore } from './stores/gameStore'

// [tuning] MVP: autosave ~10s + on close. Debounce meaningful events by 2s.
const PERIODIC_MS = 10_000
const DEBOUNCE_MS = 2_000

let periodic: ReturnType<typeof setInterval> | null = null
let debounce: ReturnType<typeof setTimeout> | null = null
let unsubscribe: (() => void) | null = null
let onBeforeUnload: (() => void) | null = null

export function startAutosave(adapter: StorageAdapter): void {
  stopAutosave()

  const save = (): void => {
    void saveGame(adapter, useGameStore.getState().game)
  }

  periodic = setInterval(save, PERIODIC_MS)

  // Read-only event subscriber (D7): observes meaningful changes — purchases and
  // every spatial op — and triggers a debounced save.
  const MEANINGFUL: ReadonlySet<string> = new Set([
    'buildingBought',
    'buildingPlaced',
    'buildingMoved',
    'buildingRemoved',
  ])
  unsubscribe = bus.subscribe((event) => {
    if (!MEANINGFUL.has(event.type)) return
    if (debounce !== null) clearTimeout(debounce)
    debounce = setTimeout(save, DEBOUNCE_MS)
  })

  if (typeof window !== 'undefined') {
    onBeforeUnload = save
    window.addEventListener('beforeunload', onBeforeUnload)
  }
}

export function stopAutosave(): void {
  if (periodic !== null) {
    clearInterval(periodic)
    periodic = null
  }
  if (debounce !== null) {
    clearTimeout(debounce)
    debounce = null
  }
  if (unsubscribe !== null) {
    unsubscribe()
    unsubscribe = null
  }
  if (onBeforeUnload !== null && typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', onBeforeUnload)
    onBeforeUnload = null
  }
}
