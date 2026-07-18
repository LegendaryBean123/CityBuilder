// uiStore (§5.1): ephemeral view state that is never saved and never affects the
// sim. It holds the "welcome back" summary from offline catch-up plus the board's
// interaction mode (M2): which entity is selected, and what the player is currently
// arming to place or move. Keeping this out of gameStore is what guarantees save
// files never contain transient UI concerns (and undo never reverts a "selection").

import { create } from 'zustand'
import type { OfflineSummary } from '../../persistence/offline'

/** What a board click will do next. 'idle' = inspect; 'placing' = drop from inventory; 'moving' = relocate. */
export type BoardMode =
  | { readonly kind: 'idle' }
  | { readonly kind: 'placing'; readonly defId: string }
  | { readonly kind: 'moving'; readonly entityId: string }

export interface UiStoreState {
  readonly welcomeBack: OfflineSummary | null
  readonly selectedEntityId: string | null
  readonly mode: BoardMode
  showWelcomeBack: (summary: OfflineSummary) => void
  dismissWelcomeBack: () => void
  selectEntity: (entityId: string | null) => void
  armPlace: (defId: string) => void
  armMove: (entityId: string) => void
  clearMode: () => void
  /** Return all ephemeral view state to its just-loaded defaults (used on restart). */
  reset: () => void
}

const INITIAL_UI = {
  welcomeBack: null,
  selectedEntityId: null,
  mode: { kind: 'idle' },
} as const

export const useUiStore = create<UiStoreState>((set) => ({
  ...INITIAL_UI,
  showWelcomeBack: (summary) => set({ welcomeBack: summary }),
  dismissWelcomeBack: () => set({ welcomeBack: null }),
  // Selecting an entity leaves any arm-to-place mode (they are mutually exclusive).
  selectEntity: (entityId) => set({ selectedEntityId: entityId, mode: { kind: 'idle' } }),
  // Arming from the tray toggles: re-arming the same def cancels.
  armPlace: (defId) =>
    set((s) =>
      s.mode.kind === 'placing' && s.mode.defId === defId
        ? { mode: { kind: 'idle' } }
        : { mode: { kind: 'placing', defId }, selectedEntityId: null },
    ),
  armMove: (entityId) => set({ mode: { kind: 'moving', entityId } }),
  clearMode: () => set({ mode: { kind: 'idle' } }),
  reset: () => set({ ...INITIAL_UI }),
}))
