import { create } from 'zustand'

/**
 * Example store to verify the Zustand wiring only — NOT game logic.
 * Real game state will follow the architecture in TDD.md (sim-backed gameStore + view-only uiStore).
 */
interface CounterState {
  count: number
  increment: () => void
  reset: () => void
}

export const useCounterStore = create<CounterState>((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
  reset: () => set({ count: 0 }),
}))
