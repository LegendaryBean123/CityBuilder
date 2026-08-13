// uiStore (§5.1): ephemeral view state that is never saved and never affects the
// sim. It holds the "welcome back" summary from offline catch-up plus the board's
// interaction mode (M2): which entity is selected, and what the player is currently
// arming to place or move. Keeping this out of gameStore is what guarantees save
// files never contain transient UI concerns (and undo never reverts a "selection").

import { create } from 'zustand'
import type { OfflineSummary } from '../../persistence/offline'
import type { BuildingSort } from '../../systems/advisor/bottleneck'

/** What a board click will do next. 'idle' = inspect; 'placing' = drop from inventory; 'moving' = relocate. */
export type BoardMode =
  | { readonly kind: 'idle' }
  | { readonly kind: 'placing'; readonly defId: string }
  | { readonly kind: 'moving'; readonly entityId: string }

/**
 * Which of the three canvases is showing (M11, GDD §16 / TDD §9.2). Navigation is *view state*,
 * not routing: three canvases swapped behind one persistent frame, so the HUD never unmounts and
 * there is no URL to keep in step in an offline single-player game.
 */
export type GameWindow = 'build' | 'manage' | 'city'

/**
 * A cross-window jump target (M11): the building to flash after switching to the City window, so
 * the eye finds it on a board of 256 tiles. `key` increments per jump, so jumping to the *same*
 * building twice re-triggers the highlight instead of looking like nothing happened.
 */
export interface BuildingHighlight {
  readonly entityId: string
  readonly key: number
}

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
  /** The visible canvas (M11). Starts on City: the board plus one gather action is the whole
   *  game at minute one (GDD Gap 5), and it is where onboarding points. */
  readonly activeWindow: GameWindow
  /** The building to flash on the board after a cross-window jump, or null. */
  readonly highlight: BuildingHighlight | null
  /** How the Manage building list is ordered (M11). Defaults to bottleneck — problems on top. */
  readonly buildingSort: BuildingSort
  /** Whether the Manage building list is filtered to problems only. On by default: the dense
   *  screen must open showing what needs doing, not everything it knows (GDD §18). */
  readonly issuesOnly: boolean
  /** Whether the Manage "Trends" graphs are expanded. Off by default (progressive disclosure). */
  readonly trendsOpen: boolean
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
  /** Switch canvases (M11). */
  setActiveWindow: (window: GameWindow) => void
  /**
   * The cross-window link (M11, GDD Gap 1): show me this building *on the board*. One action so
   * every caller — a ledger contribution row, a workforce row — jumps the same way: switch to
   * City, select it (which opens its detail panel), and flash its tile. It reuses the existing
   * entity id and the existing selection; no second copy of "where things are" is introduced.
   */
  jumpToBuilding: (entityId: string) => void
  /**
   * The other cross-window link: explain this resource. Breakdowns live in exactly one place —
   * the Manage ledger — so tapping a HUD chip from any window goes there and opens that row,
   * rather than growing a second copy of the same panel in the frame.
   */
  jumpToResource: (resourceId: string) => void
  /** Drop the post-jump flash once it has played. */
  clearHighlight: () => void
  setBuildingSort: (sort: BuildingSort) => void
  toggleIssuesOnly: () => void
  toggleTrends: () => void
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
  activeWindow: 'city',
  highlight: null,
  buildingSort: 'bottleneck',
  issuesOnly: true,
  trendsOpen: false,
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
  setActiveWindow: (activeWindow) => set({ activeWindow }),
  // Selecting through the same path a board tap uses keeps one selection model across the
  // windows — the jump lands the player in the City's ordinary select→inspect→act grammar.
  jumpToBuilding: (entityId) =>
    set((s) => ({
      activeWindow: 'city',
      selectedEntityId: entityId,
      selectedResourceId: null,
      mode: { kind: 'idle' },
      highlight: { entityId, key: (s.highlight?.key ?? 0) + 1 },
    })),
  jumpToResource: (resourceId) =>
    set((s) => ({
      activeWindow: 'manage',
      // Same toggle rule as tapping the row itself, so the chip and the row behave alike.
      selectedResourceId: s.selectedResourceId === resourceId ? null : resourceId,
      selectedEntityId: null,
    })),
  clearHighlight: () => set({ highlight: null }),
  setBuildingSort: (buildingSort) => set({ buildingSort }),
  toggleIssuesOnly: () => set((s) => ({ issuesOnly: !s.issuesOnly })),
  toggleTrends: () => set((s) => ({ trendsOpen: !s.trendsOpen })),
  reset: () => set({ ...INITIAL_UI }),
}))
