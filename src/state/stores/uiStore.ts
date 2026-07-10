// uiStore (§5.1): ephemeral view state that is never saved and never affects the
// sim. In M1 it holds only the "welcome back" summary produced by offline
// catch-up on load. Keeping this out of gameStore is what guarantees save files
// never contain transient UI concerns.

import { create } from 'zustand'
import type { OfflineSummary } from '../../persistence/offline'

export interface UiStoreState {
  readonly welcomeBack: OfflineSummary | null
  showWelcomeBack: (summary: OfflineSummary) => void
  dismissWelcomeBack: () => void
}

export const useUiStore = create<UiStoreState>((set) => ({
  welcomeBack: null,
  showWelcomeBack: (summary) => set({ welcomeBack: summary }),
  dismissWelcomeBack: () => set({ welcomeBack: null }),
}))
