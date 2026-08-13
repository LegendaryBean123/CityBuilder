// @vitest-environment jsdom
// UI smoke for the Restart quality-of-life button (R4: UI gets smoke coverage).
// Drives the real GameScreen through the DOM — play a little, then Restart — to
// confirm the two-step confirm wipes the city back to a fresh first-launch state
// (and that Cancel leaves progress untouched).
//
// Since M11 the play-a-little half spans two windows (buy in Build, place in City), which
// makes this incidentally the frame's end-to-end navigation check: the same session moves
// between canvases and the game state follows.
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { GameScreen } from './GameScreen'
import { useUiStore } from '../state/stores/uiStore'

/** A window tab. Matched by prefix because a tab's accessible name grows an attention badge. */
const tab = (name: string): HTMLElement => screen.getByRole('tab', { name: new RegExp(`^${name}`) })

describe('restart button', () => {
  // The frame's active window is ephemeral view state shared across tests in this file.
  beforeEach(() => useUiStore.getState().reset())

  it('plays a bit, then Restart wipes the city back to fresh', async () => {
    render(<GameScreen />)

    // Let initGame() settle (async load of the empty save + loop/autosave start).
    await waitFor(() => expect(screen.getByText('Gather Wood (+1)')).toBeInTheDocument())

    // 1) Play: gather 25 wood in the City, then buy a Lumber Camp in Build (cost 25 wood).
    const gather = screen.getByText('Gather Wood (+1)')
    for (let i = 0; i < 25; i++) fireEvent.click(gather)

    fireEvent.click(tab('Build'))
    const buy = await screen.findByText(/^Buy Lumber Camp/)
    fireEvent.click(buy)

    // Back to the City: the bought camp now sits in the inventory tray ("Lumber Camp ×1"), and
    // the HUD advisor reflects the unplaced building — both are clean inventory signals.
    fireEvent.click(tab('City'))
    const tray = () => screen.getByLabelText('Inventory')
    await waitFor(() => expect(within(tray()).getByText(/Lumber Camp ×1/)).toBeInTheDocument())
    expect(screen.getByText(/You have 1 building to place/)).toBeInTheDocument()

    // 2) Restart: first click arms the confirm banner (destructive → two-step).
    fireEvent.click(screen.getByText('Restart'))
    const banner = await screen.findByText(/Restart from scratch/)
    expect(banner).toBeInTheDocument()

    // Confirm — the second "Restart" lives inside the banner's button group.
    const bannerRow = banner.parentElement as HTMLElement
    fireEvent.click(within(bannerRow).getByText('Restart'))

    // 3) Fresh again: banner gone, inventory empty, advisor no longer nags to place.
    await waitFor(() => expect(screen.queryByText(/Restart from scratch/)).not.toBeInTheDocument())
    expect(screen.getByText(/Inventory empty/)).toBeInTheDocument()
    expect(screen.queryByText(/You have 1 building to place/)).not.toBeInTheDocument()
  })

  it('PROBE: Cancel dismisses the confirm without wiping progress', async () => {
    render(<GameScreen />)
    await waitFor(() => expect(screen.getByText('Gather Wood (+1)')).toBeInTheDocument())

    const gather = screen.getByText('Gather Wood (+1)')
    for (let i = 0; i < 25; i++) fireEvent.click(gather)
    fireEvent.click(tab('Build'))
    fireEvent.click(await screen.findByText(/^Buy Lumber Camp/))
    fireEvent.click(tab('City'))
    await waitFor(() =>
      expect(
        within(screen.getByLabelText('Inventory')).getByText(/Lumber Camp ×1/),
      ).toBeInTheDocument(),
    )

    // Arm restart, then Cancel — the camp must survive.
    fireEvent.click(screen.getByText('Restart'))
    const banner = await screen.findByText(/Restart from scratch/)
    fireEvent.click(within(banner.parentElement as HTMLElement).getByText('Cancel'))

    await waitFor(() => expect(screen.queryByText(/Restart from scratch/)).not.toBeInTheDocument())
    expect(
      within(screen.getByLabelText('Inventory')).getByText(/Lumber Camp ×1/),
    ).toBeInTheDocument()
  })
})
