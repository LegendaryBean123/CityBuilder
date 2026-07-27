// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResourceBreakdown } from './ResourceBreakdown'

const baseProps = {
  name: 'Food',
  produced: 1,
  foodConsumed: 0.3,
  net: 0.7,
  contributions: [{ entityId: 'e1', name: 'Farm', position: { x: 2, y: 3 }, amount: 1 }],
  onPick: () => {},
  onClose: () => {},
}

describe('<ResourceBreakdown>', () => {
  it('shows contributions, food consumption, and the net rate', () => {
    render(<ResourceBreakdown {...baseProps} />)
    expect(screen.getByText('Farm')).toBeInTheDocument()
    expect(screen.getByText(/\(2,3\)/)).toBeInTheDocument()
    expect(screen.getByText('Citizens eat')).toBeInTheDocument()
    expect(screen.getByText(/-0\.3\/s/)).toBeInTheDocument()
    expect(screen.getByText('Net')).toBeInTheDocument()
  })

  it('shows a recipe consumer as a negative row (M7)', () => {
    render(
      <ResourceBreakdown
        name="Wood"
        produced={2}
        foodConsumed={0}
        net={0}
        contributions={[
          { entityId: 'lc', name: 'Lumber Camp', position: { x: 0, y: 0 }, amount: 2 },
          { entityId: 'sm', name: 'Sawmill', position: { x: 1, y: 0 }, amount: -2 },
        ]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    )
    // The consuming building shows a red −2/s draw; no "Citizens eat" line for Wood.
    expect(screen.getByText('Sawmill')).toBeInTheDocument()
    expect(screen.getByText(/-2\/s/)).toBeInTheDocument()
    expect(screen.queryByText('Citizens eat')).not.toBeInTheDocument()
  })

  it('fires onPick for a contribution and onClose', async () => {
    const onPick = vi.fn()
    const onClose = vi.fn()
    render(<ResourceBreakdown {...baseProps} onPick={onPick} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /Farm/ }))
    await userEvent.click(screen.getByRole('button', { name: /close breakdown/i }))
    expect(onPick).toHaveBeenCalledWith('e1')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('handles an empty (nothing-uses-it) breakdown', () => {
    render(
      <ResourceBreakdown {...baseProps} produced={0} foodConsumed={0} net={0} contributions={[]} />,
    )
    expect(screen.getByText(/No building produces or uses Food yet/i)).toBeInTheDocument()
  })
})
