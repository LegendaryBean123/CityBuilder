// @vitest-environment jsdom
//
// Research-panel smoke test (R4): opening the tree must mount without crashing. This is a
// regression guard for the zustand-v5 snapshot rule — a selector that builds a fresh object
// every call makes React's useSyncExternalStore loop forever and blanks the screen.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { setGame, useGameStore } from '../state/stores/gameStore'
import { useUiStore } from '../state/stores/uiStore'
import { createInitialState } from '../systems/sim/pipeline'
import { registry } from '../state/runtime'
import { selectTechTree } from '../state/selectors'
import { RESEARCH, TOWN } from '../content'
import { IMPROVED_TOOLS } from '../content/tech'
import { inEra } from '../test/city'

/** Research is a Build-window verb since M11 ("what do I invest in?"), so tests navigate there. */
const buildTab = (): HTMLElement => screen.getByRole('tab', { name: 'Build' })

/**
 * Seed a run with `rp` Research banked and the city chartered as a Town — the era that reveals
 * research (M10) — so a node is actually researchable from the UI.
 */
function seedWithResearch(rp: number): void {
  const game = inEra(createInitialState(registry, 1), TOWN)
  const { city } = game.world
  setGame({
    ...game,
    world: {
      ...game.world,
      city: {
        ...city,
        resources: { ...city.resources, [RESEARCH]: { ...city.resources[RESEARCH], amount: rp } },
      },
    },
  })
}

describe('research panel', () => {
  beforeEach(() => {
    setGame(createInitialState(registry, 1))
    useUiStore.getState().reset() // ephemeral view state (panel open/selection) between tests
  })
  afterEach(() => cleanup())

  it('opens the tech tree when the Research button is clicked', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(buildTab())
    await user.click(screen.getByRole('button', { name: /^Research( ▾)?( •)?$/ }))
    expect(screen.getByRole('region', { name: /research tree/i })).toBeInTheDocument()
  })

  it('researching a node from the panel dispatches the intent and unlocks it', async () => {
    const user = userEvent.setup()
    seedWithResearch(100)
    render(<App />)

    await user.click(buildTab())
    await user.click(screen.getByRole('button', { name: /^Research( ▾)?( •)?$/ }))
    const node = screen.getByText('Improved Toolmaking').closest('li')
    expect(node).not.toBeNull()
    await user.click(within(node as HTMLElement).getByRole('button', { name: 'Research' }))

    expect(useGameStore.getState().game.world.city.research.unlocked).toContain(IMPROVED_TOOLS)
  })

  it('selectTechTree is referentially stable across reads of unchanged state', () => {
    // The store is read through useSyncExternalStore: a fresh array per call loops React forever.
    const s = useGameStore.getState()
    expect(selectTechTree(s)).toBe(selectTechTree(s))
  })
})
