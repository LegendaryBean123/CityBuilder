// @vitest-environment jsdom
//
// Manage window smoke + intent tests (R4: UI gets smoke and intent coverage, not component
// coverage). What is worth pinning here is exactly what the milestone promises:
//   • the dashboard opens *clean* — problems only, graphs collapsed (progressive disclosure),
//   • every number can be traced to its cause in one tap (the breakdown),
//   • the controls do what they say (filter, sort, ±workers, jump-to-building),
//   • and the write path is still intents — the window never touches game state itself.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { setGame, useGameStore } from '../state/stores/gameStore'
import { useUiStore } from '../state/stores/uiStore'
import { createInitialState } from '../systems/sim/pipeline'
import { registry } from '../state/runtime'
import { selectBuildingRows, selectLedger, selectWorkforce } from '../state/selectors'
import { FOOD, WOOD } from '../content'
import { FARM, LUMBER_CAMP } from '../content/buildings'
import type { EntityState, GameState } from '../types/state'

const manageTab = (): HTMLElement => screen.getByRole('tab', { name: /^Manage/ })
const panel = (name: RegExp): HTMLElement => screen.getByRole('region', { name })

const at = (id: string, defId: string, x: number, y: number, workers: number): EntityState => ({
  id,
  defId,
  position: { x, y },
  workers,
})

/**
 * A run with a staffed Lumber Camp and an unstaffed Farm — one healthy building and one
 * genuine problem, which is the minimum needed to tell "filtered to issues" from "empty".
 */
function playedCity(
  entities: readonly EntityState[] = [at('e1', LUMBER_CAMP, 0, 0, 2), at('e2', FARM, 1, 0, 0)],
): GameState {
  const game = createInitialState(registry, 1)
  const { city } = game.world
  return {
    ...game,
    world: {
      ...game.world,
      city: {
        ...city,
        entities,
        population: 4,
        resources: {
          ...city.resources,
          [WOOD]: { ...city.resources[WOOD], amount: 100 },
          [FOOD]: { ...city.resources[FOOD], amount: 60 },
        },
      },
    },
  }
}

describe('Manage window', () => {
  beforeEach(() => {
    setGame(createInitialState(registry, 1))
    useUiStore.getState().reset()
  })
  afterEach(() => cleanup())

  it('opens on a clean default: rates and problems, with the graphs collapsed', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    // The ledger is always present — it *is* the window's headline.
    expect(panel(/resources/i)).toBeInTheDocument()
    expect(panel(/workforce/i)).toBeInTheDocument()
    // Trends exist but are shut: history is depth-on-demand, not default furniture.
    const trends = panel(/trends/i)
    expect(within(trends).getByRole('button', { expanded: false })).toBeInTheDocument()
    expect(within(trends).queryByRole('img')).not.toBeInTheDocument()
  })

  it('shows amounts, net rates and a time forecast for each resource', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const ledger = panel(/resources/i)
    // A staffed Lumber Camp makes Wood, so the Wood row shows stock against cap, a positive
    // rate, and predicts the cap rather than leaving the player to discover it.
    const wood = within(ledger).getByRole('button', { name: /Wood — why this rate/i })
    expect(wood).toHaveTextContent('100 / 1,000')
    expect(wood).toHaveTextContent(/\+\d+(\.\d+)?\/s/)
    expect(wood).toHaveTextContent(/~\d+[smh] to full/)
    // Citizens eat (0.1/s each — P1) and nothing farms yet, so Food drains at exactly the
    // pool's demand and the row says how long the city has.
    const food = within(ledger).getByRole('button', { name: /Food — why this rate/i })
    expect(food).toHaveTextContent('−0.4/s')
    expect(food).toHaveTextContent(/~\d+[smh] to empty/)
  })

  it('traces a rate to its cause in one tap, naming the buildings behind it', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const ledger = panel(/resources/i)
    const wood = within(ledger).getByRole('button', { name: /Wood — why this rate/i })
    // Whatever rate the ledger advertises, the breakdown must account for exactly that figure —
    // this is the milestone's traceability criterion made executable. (Here it is 1.1/s, not
    // the Camp's rated 1.0: the forest tile it sits on is already in the number.)
    const shownRate = wood.textContent?.match(/[+−][\d.]+\/s/)?.[0]
    expect(shownRate).toBeDefined()

    await user.click(wood)

    // The breakdown is the M6 component fed by the same entityProduction the sim runs, so the
    // explanation cannot drift from the applied rate.
    const breakdown = screen.getByLabelText('Wood breakdown')
    expect(within(breakdown).getByText(/Lumber Camp/)).toBeInTheDocument()
    expect(breakdown).toHaveTextContent(shownRate as string)
  })

  it('the building list opens filtered to problems, and the toggle reveals the rest', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const buildings = panel(/buildings/i)
    // Default: only the unstaffed Farm — the healthy Camp is not something to act on.
    expect(within(buildings).getByText(/^Farm/)).toBeInTheDocument()
    expect(within(buildings).queryByText(/^Lumber Camp/)).not.toBeInTheDocument()

    await user.click(within(buildings).getByRole('button', { name: /issues only/i }))
    expect(within(buildings).getByText(/^Lumber Camp/)).toBeInTheDocument()
  })

  it('tells a healthy city that there is nothing to do, rather than showing a wall of rows', async () => {
    const user = userEvent.setup()
    setGame(playedCity([at('e1', LUMBER_CAMP, 0, 0, 2), at('e2', FARM, 1, 0, 2)]))
    render(<App />)
    await user.click(manageTab())

    expect(within(panel(/buildings/i)).getByText(/Nothing needs attention/i)).toBeInTheDocument()
  })

  it('sorts by bottleneck first, and re-orders on demand without touching the economy', async () => {
    const user = userEvent.setup()
    // Two problems of different severity plus a healthy one, so order is observable.
    setGame(
      playedCity([
        at('e1', LUMBER_CAMP, 0, 0, 2), // healthy
        at('e2', FARM, 1, 0, 0), // unstaffed
        at('e3', LUMBER_CAMP, 2, 0, 1), // understaffed
      ]),
    )
    render(<App />)
    await user.click(manageTab())

    const buildings = panel(/buildings/i)
    await user.click(within(buildings).getByRole('button', { name: /issues only/i })) // show all

    const names = () =>
      within(buildings)
        .getAllByRole('listitem')
        .map((li) => li.textContent ?? '')
    // Bottleneck order puts the unstaffed Farm above the half-staffed and healthy Camps.
    expect(names()[0]).toMatch(/^Farm/)

    const before = useGameStore.getState().game.world.city.entities
    await user.click(within(buildings).getByRole('button', { name: 'Name' }))
    expect(names()[0]).toMatch(/^Farm/) // alphabetically first here too, but by a different rule
    // Sorting is view state: the simulation is untouched by looking at it differently.
    expect(useGameStore.getState().game.world.city.entities).toBe(before)
  })

  it('assigning and unassigning a worker goes through intents and moves real staffing', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const buildings = panel(/buildings/i)
    await user.click(within(buildings).getByRole('button', { name: /Assign worker to Farm/i }))
    const staffed = useGameStore.getState().game.world.city.entities.find((e) => e.id === 'e2')
    expect(staffed?.workers).toBe(1)

    await user.click(within(buildings).getByRole('button', { name: /Unassign worker from Farm/i }))
    expect(
      useGameStore.getState().game.world.city.entities.find((e) => e.id === 'e2')?.workers,
    ).toBe(0)
  })

  it('keeps a row in place while you are working on it, then drops it on a fresh look', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const buildings = panel(/buildings/i)
    // Staffing the Farm resolves its issue (unstaffed → understaffed). The row must stay so
    // the second slot can be filled — the control cannot vanish out from under the click.
    await user.click(within(buildings).getByRole('button', { name: /Assign worker to Farm/i }))
    expect(within(buildings).getByText(/^Farm/)).toBeInTheDocument()
    expect(within(buildings).getByText(/Understaffed/)).toBeInTheDocument()
    await user.click(within(buildings).getByRole('button', { name: /Assign worker to Farm/i }))
    expect(
      useGameStore.getState().game.world.city.entities.find((e) => e.id === 'e2')?.workers,
    ).toBe(2)

    // Leaving and returning asks the question again: the solved Farm is no longer an issue.
    await user.click(screen.getByRole('tab', { name: /^City/ }))
    await user.click(manageTab())
    expect(within(panel(/buildings/i)).queryByText(/^Farm/)).not.toBeInTheDocument()
  })

  it('jumps from a building row to that building on the City board', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    await user.click(screen.getByRole('button', { name: /Show Farm at 1,0 in the city/i }))

    // The jump switches canvas *and* selects, so the player lands in the City's ordinary
    // select→inspect→act grammar with the building's full breakdown already open.
    expect(useUiStore.getState().activeWindow).toBe('city')
    expect(useUiStore.getState().selectedEntityId).toBe('e2')
    expect(useUiStore.getState().highlight?.entityId).toBe('e2')
    expect(screen.getByLabelText('Selection')).toHaveTextContent('Farm')
  })

  it('jumps from a contribution row to the building producing it', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    await user.click(screen.getByRole('button', { name: /Wood — why this rate/i }))
    const breakdown = screen.getByLabelText('Wood breakdown')
    await user.click(within(breakdown).getByText(/Lumber Camp/))

    expect(useUiStore.getState().activeWindow).toBe('city')
    expect(useUiStore.getState().selectedEntityId).toBe('e1')
  })

  it('expands the trend graphs on demand, drawn from the stats ring buffer', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)
    await user.click(manageTab())

    const trends = panel(/trends/i)
    await user.click(within(trends).getByRole('button', { expanded: false }))
    // One chart per series the M8 ring records: population, produced, consumed.
    expect(within(trends).getAllByRole('img')).toHaveLength(3)
    expect(within(trends).getByLabelText(/Population over the last/i)).toBeInTheDocument()
  })

  it('badges the Manage tab with the same issues the window lists', () => {
    setGame(playedCity())
    render(<App />)
    // Food draining + the unstaffed Farm + idle citizens with open jobs = 3, and the badge is
    // literally `countIssues` over the same rows the window renders, so it cannot overstate.
    const s = useGameStore.getState()
    const expected =
      selectLedger(s).filter((r) => r.netRate < 0).length +
      selectBuildingRows(s).filter((r) => r.hasIssue).length +
      1 // idle citizens with somewhere to go
    expect(expected).toBe(3)
    expect(manageTab()).toHaveAccessibleName(/3 needing attention/)
  })

  it('the HUD sends a tapped resource to its ledger row', async () => {
    const user = userEvent.setup()
    setGame(playedCity())
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Wood — show breakdown/i }))
    expect(useUiStore.getState().activeWindow).toBe('manage')
    expect(screen.getByLabelText('Wood breakdown')).toBeInTheDocument()
  })

  it('the dashboard selectors are referentially stable across reads of unchanged state', () => {
    // Object-returning selectors are read through useSyncExternalStore: a fresh object per call
    // loops React forever (the regression the city memo exists to prevent).
    setGame(playedCity())
    const s = useGameStore.getState()
    expect(selectLedger(s)).toBe(selectLedger(s))
    expect(selectBuildingRows(s)).toBe(selectBuildingRows(s))
    expect(selectWorkforce(s)).toBe(selectWorkforce(s))
  })
})
