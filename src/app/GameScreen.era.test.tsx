// @vitest-environment jsdom
//
// Era UI smoke + intent tests (R4: UI gets smoke and intent coverage, not component coverage).
// Three things must hold: the panel renders the gate legibly, the Advance button dispatches the
// intent and moves the run up a rung, and the `eraAdvanced` event reaches the banner through the
// bus subscriber — the milestone's "EraAdvanced drives UI reveals" wiring, end to end.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { setGame, useGameStore } from '../state/stores/gameStore'
import { useUiStore } from '../state/stores/uiStore'
import { createInitialState } from '../systems/sim/pipeline'
import { registry } from '../state/runtime'
import { selectEraProgress } from '../state/selectors'
import { accrueEvents } from '../systems/stats'
import { WOOD, FOOD, STONE, SETTLEMENT, VILLAGE } from '../content'
import type { GameState } from '../types/state'

const eraButton = (): HTMLElement =>
  screen.getByRole('button', { name: /^(Primitive Settlement|Village|Town)( ▾)?( •)?$/ })

/** A run parked on a fully-satisfied Village gate: stocked ledger + genuinely accrued stats. */
function readyToAdvance(): GameState {
  const game = createInitialState(registry, 1)
  const { city } = game.world
  const resources = { ...city.resources }
  for (const [id, amount] of Object.entries({ [WOOD]: 5000, [STONE]: 5000, [FOOD]: 5000 })) {
    resources[id] = { ...resources[id], amount }
  }
  // Fold real events, so the gate is read off the same aggregate the sim would have built.
  const stats = accrueEvents(
    city.stats,
    [
      { type: 'resourceProduced', resourceId: WOOD, amount: 1000 },
      { type: 'resourceProduced', resourceId: FOOD, amount: 1000 },
    ],
    1,
  )
  return { ...game, world: { ...game.world, city: { ...city, resources, stats } } }
}

describe('era panel', () => {
  beforeEach(() => {
    setGame(createInitialState(registry, 1))
    useUiStore.getState().reset()
  })
  afterEach(() => cleanup())

  it('opens the Advancement Project panel, naming the era and its conditions', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(eraButton())
    const panel = screen.getByRole('region', { name: /era/i })
    expect(panel).toBeInTheDocument()
    expect(panel).toHaveTextContent('Advance to the Village')
    // The checklist is shown with progress, so the gate is never a mystery (Pillar 5).
    expect(panel).toHaveTextContent(/Any 2 of these/i)
    expect(panel).toHaveTextContent(/Produce \d+ Wood/)
  })

  it('advancing dispatches the intent, moves the era, and announces it via EraAdvanced', async () => {
    const user = userEvent.setup()
    setGame(readyToAdvance())
    render(<App />)

    await user.click(eraButton())
    await user.click(screen.getByRole('button', { name: 'Advance Era' }))

    expect(useGameStore.getState().game.world.city.era.currentId).toBe(VILLAGE)
    // The banner is driven by the bus subscriber reacting to `eraAdvanced`, not by the click.
    await waitFor(() => expect(screen.getByText(/A new era begins/i)).toBeInTheDocument())
  })

  it('the Advance button is disabled while the gate is unmet', async () => {
    const user = userEvent.setup()
    render(<App />) // fresh run: nothing produced, nothing banked

    await user.click(eraButton())
    expect(screen.getByRole('button', { name: 'Advance Era' })).toBeDisabled()
    expect(useGameStore.getState().game.world.city.era.currentId).toBe(SETTLEMENT)
  })

  it('selectEraProgress is referentially stable across reads of unchanged state', () => {
    // Object-returning selectors are read through useSyncExternalStore: a fresh object per call
    // loops React forever (the M9 regression this memo exists to prevent).
    const s = useGameStore.getState()
    expect(selectEraProgress(s)).toBe(selectEraProgress(s))
  })
})
