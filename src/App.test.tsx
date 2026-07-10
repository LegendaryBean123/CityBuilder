// @vitest-environment jsdom
//
// UI smoke harness (R4): renders the real app and confirms it mounts and that a
// button dispatches the right intent into the sim — not component coverage. The
// heavy logic is covered by the headless sim/persistence tests.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { setGame } from './state/stores/gameStore'
import { createInitialState } from './systems/sim/pipeline'
import { registry } from './state/runtime'
import { selectResourceAmount } from './state/selectors'
import { useGameStore } from './state/stores/gameStore'
import { WOOD } from './content'

const woodNow = () => selectResourceAmount(WOOD)(useGameStore.getState())

describe('<App /> smoke', () => {
  beforeEach(() => {
    setGame(createInitialState(registry, 1)) // reset the shared store between tests
  })
  afterEach(() => cleanup())

  it('renders the game screen', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /idle city builder/i })).toBeInTheDocument()
  })

  it('the Gather button dispatches a tap intent that increases Wood', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(woodNow()).toBe(0)
    await user.click(screen.getByRole('button', { name: /gather wood/i }))
    // No producers yet, so background ticks add nothing — the click is the only change.
    expect(woodNow()).toBe(1)
  })
})
