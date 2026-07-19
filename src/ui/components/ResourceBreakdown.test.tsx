// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResourceBreakdown } from './ResourceBreakdown'

const baseProps = {
  name: 'Food',
  produced: 1,
  consumed: 0.3,
  net: 0.7,
  contributions: [{ entityId: 'e1', name: 'Farm', position: { x: 2, y: 3 }, amount: 1 }],
  onPick: () => {},
  onClose: () => {},
}

describe('<ResourceBreakdown>', () => {
  it('shows contributions, consumption, and the net rate', () => {
    render(<ResourceBreakdown {...baseProps} />)
    expect(screen.getByText('Farm')).toBeInTheDocument()
    expect(screen.getByText(/\(2,3\)/)).toBeInTheDocument()
    expect(screen.getByText('Citizens eat')).toBeInTheDocument()
    expect(screen.getByText(/-0\.3\/s/)).toBeInTheDocument()
    expect(screen.getByText('Net')).toBeInTheDocument()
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

  it('handles an empty (nothing-produces-it) breakdown', () => {
    render(
      <ResourceBreakdown {...baseProps} produced={0} consumed={0} net={0} contributions={[]} />,
    )
    expect(screen.getByText(/No building produces Food yet/i)).toBeInTheDocument()
  })
})
