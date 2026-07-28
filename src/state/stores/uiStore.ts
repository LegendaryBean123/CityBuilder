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
  /** The HUD resource whose breakdown popover is open (tap-to-explain legibility), or null. */
  readonly selectedResourceId: string | null
  /** Whether the player dismissed the first-run coach-marks this session (ephemeral). */
  readonly onboardingDismissed: boolean
  /** Whether the research tree panel is open (M9). Ephemeral view state — never saved. */
  readonly techPanelOpen: boolean
  /** Whether the era / Advancement Project panel is open (M10). Ephemeral — never saved. */
  readonly eraPanelOpen: boolean
  /**
   * The era just entered, held for a celebratory banner until dismissed (M10). Ephemeral: the
   * *fact* of the era lives in `gameStore`; this is only the notification about it, so a reload
   * doesn't re-congratulate the player and the banner never becomes save state.
   */
  readonly eraAdvancedTo: string | null
  readonly mode: BoardMode
  showWelcomeBack: (summary: OfflineSummary) => void
  dismissWelcomeBack: () => void
  dismissOnboarding: () => void
  /** Open/close the research tree panel (M9). */
  toggleTechPanel: () => void
  /** Open/close the era panel (M10). */
  toggleEraPanel: () => void
  /** Announce an era transition (called by the event-bus subscriber), and dismiss it. */
  showEraAdvanced: (eraName: string) => void
  dismissEraAdvanced: () => void
  selectEntity: (entityId: string | null) => void
  /** Open/close a resource breakdown; tapping the open one again closes it (toggle). */
  selectResource: (resourceId: string | null) => void
  armPlace: (defId: string) => void
  armMove: (entityId: string) => void
  clearMode: () => void
  /** Return all ephemeral view state to its just-loaded defaults (used on restart). */
  reset: () => void
}

const INITIAL_UI = {
  welcomeBack: null,
  selectedEntityId: null,
  selectedResourceId: null,
  onboardingDismissed: false,
  techPanelOpen: false,
  eraPanelOpen: false,
  eraAdvancedTo: null,
  mode: { kind: 'idle' },
} as const

export const useUiStore = create<UiStoreState>((set) => ({
  ...INITIAL_UI,
  showWelcomeBack: (summary) => set({ welcomeBack: summary }),
  dismissWelcomeBack: () => set({ welcomeBack: null }),
  dismissOnboarding: () => set({ onboardingDismissed: true }),
  toggleTechPanel: () => set((s) => ({ techPanelOpen: !s.techPanelOpen })),
  toggleEraPanel: () => set((s) => ({ eraPanelOpen: !s.eraPanelOpen })),
  showEraAdvanced: (eraName) => set({ eraAdvancedTo: eraName }),
  dismissEraAdvanced: () => set({ eraAdvancedTo: null }),
  // Selecting an entity leaves any arm-to-place mode (mutually exclusive) and closes
  // any open resource breakdown (one inspection focus at a time).
  selectEntity: (entityId) =>
    set({ selectedEntityId: entityId, selectedResourceId: null, mode: { kind: 'idle' } }),
  // Tapping the already-open resource closes it; opening one clears the entity selection.
  selectResource: (resourceId) =>
    set((s) =>
      s.selectedResourceId === resourceId
        ? { selectedResourceId: null }
        : { selectedResourceId: resourceId, selectedEntityId: null },
    ),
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
