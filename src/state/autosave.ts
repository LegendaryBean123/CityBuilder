// Autosave (§8.2): save on meaningful change (debounced) + on a periodic timer +
// across the browser lifecycle transitions that precede losing the tab. Throttled
// so rapid actions don't thrash storage, and de-duplicated so the burst of events a
// tab-close fires doesn't write the same state repeatedly. The worst-case loss is a
// few seconds of play.
//
// Browser lifecycle (M5): none of the three unload-ish signals is reliable on its
// own — `beforeunload` is effectively desktop-only, `pagehide` covers bfcache and
// mobile navigation, and `visibilitychange`→hidden is the one signal that reliably
// fires when a mobile browser is backgrounded (the tab may then be discarded with no
// further event). We listen to all three; the dedupe below keeps their overlap from
// producing redundant writes.

import { saveGame } from '../persistence/save'
import type { StorageAdapter } from '../persistence/storage/adapter'
import type { GameState } from '../types/state'
import { bus } from './runtime'
import { useGameStore } from './stores/gameStore'

// [tuning] MVP: autosave ~10s + on close/background. Debounce meaningful events by 2s.
const PERIODIC_MS = 10_000
const DEBOUNCE_MS = 2_000

let periodic: ReturnType<typeof setInterval> | null = null
let debounce: ReturnType<typeof setTimeout> | null = null
let unsubscribe: (() => void) | null = null
let removeLifecycle: (() => void) | null = null
// The last GameState reference written. Immutable structural sharing (D2) makes
// reference-equality a sound "unchanged since the last save?" test: an idle tab
// close fires visibilitychange + pagehide + beforeunload back-to-back over the same
// state, and this collapses them to a single write.
let lastSaved: GameState | null = null

export function startAutosave(adapter: StorageAdapter): void {
  stopAutosave()

  const save = (): void => {
    const game = useGameStore.getState().game
    if (game === lastSaved) return // nothing changed since the last save — skip the spam
    lastSaved = game
    void saveGame(adapter, game)
  }

  periodic = setInterval(save, PERIODIC_MS)

  // Read-only event subscriber (D7): observes meaningful changes — purchases and
  // every spatial op — and triggers a debounced save.
  const MEANINGFUL: ReadonlySet<string> = new Set([
    'buildingBought',
    'buildingPlaced',
    'buildingMoved',
    'buildingRemoved',
    'landExpanded',
  ])
  unsubscribe = bus.subscribe((event) => {
    if (!MEANINGFUL.has(event.type)) return
    if (debounce !== null) clearTimeout(debounce)
    debounce = setTimeout(save, DEBOUNCE_MS)
  })

  if (typeof window !== 'undefined') {
    const onVisibility = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') save()
    }
    window.addEventListener('pagehide', save)
    window.addEventListener('beforeunload', save)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility)
    }
    removeLifecycle = (): void => {
      window.removeEventListener('pagehide', save)
      window.removeEventListener('beforeunload', save)
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }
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
  if (removeLifecycle !== null) {
    removeLifecycle()
    removeLifecycle = null
  }
  // Clear the dedupe fingerprint so the next session's first save always writes.
  lastSaved = null
}
