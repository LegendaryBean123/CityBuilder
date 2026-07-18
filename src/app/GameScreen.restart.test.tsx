// @vitest-environment jsdom
// UI smoke for the Restart quality-of-life button (R4: UI gets smoke coverage).
// Drives the real GameScreen through the DOM — play a little, then Restart — to
// confirm the two-step confirm wipes the city back to a fresh first-launch state
// (and that Cancel leaves progress untouched).
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { GameScreen } from './GameScreen'

describe('restart button', () => {
  it('plays a bit, then Restart wipes the city back to fresh', async () => {
    render(<GameScreen />)

    // Let initGame() settle (async load of the empty save + loop/autosave start).
    await waitFor(() => expect(screen.getByText('Gather Wood (+1)')).toBeInTheDocument())

    // 1) Play: gather 25 wood, then buy a Lumber Camp (cost 25 wood).
    const gather = screen.getByText('Gather Wood (+1)')
    for (let i = 0; i < 25; i++) fireEvent.click(gather)

    const buy = await screen.findByText(/^Buy Lumber Camp/)
    fireEvent.click(buy)

    // The bought camp now sits in the inventory tray ("Lumber Camp ×1"), and the
    // advisor reflects the unplaced building — both are clean inventory signals.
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
    fireEvent.click(await screen.findByText(/^Buy Lumber Camp/))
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
