// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SelectionPanel } from './SelectionPanel'

const baseProps = {
  name: 'Lumber Camp',
  position: { x: 1, y: 1 },
  terrain: 'grass',
  consumption: [],
  production: [
    {
      resource: 'Wood',
      base: 1,
      effective: 1.4,
      bonuses: [{ label: 'forest', percent: 0.4 }],
    },
  ],
  status: null,
  staffing: null,
  moving: false,
  onMove: () => {},
  onRemove: () => {},
  onClose: () => {},
}

describe('<SelectionPanel>', () => {
  it('shows the building, its tile, and the adjacency breakdown', () => {
    render(<SelectionPanel {...baseProps} />)
    expect(screen.getByText('Lumber Camp')).toBeInTheDocument()
    expect(screen.getByText(/tile 1,1/i)).toBeInTheDocument()
    expect(screen.getByText('1.4/s')).toBeInTheDocument()
    expect(screen.getByText(/\+40% forest/i)).toBeInTheDocument()
  })

  it('shows a refined building’s recipe inputs and a starved status (M7)', () => {
    render(
      <SelectionPanel
        {...baseProps}
        name="Sawmill"
        consumption={[{ resource: 'Wood', effective: 2 }]}
        production={[{ resource: 'Planks', base: 1, effective: 1, bonuses: [] }]}
        status={{ label: 'Starved — needs Wood', tone: 'starved' }}
      />,
    )
    expect(screen.getByText('Consumes')).toBeInTheDocument()
    expect(screen.getByText(/−2\/s/)).toBeInTheDocument()
    expect(screen.getByText('Produces')).toBeInTheDocument()
    expect(screen.getByText(/Starved — needs Wood/)).toBeInTheDocument()
  })

  it('fires move / remove / close callbacks', async () => {
    const onMove = vi.fn()
    const onRemove = vi.fn()
    const onClose = vi.fn()
    render(<SelectionPanel {...baseProps} onMove={onMove} onRemove={onRemove} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /^move$/i }))
    await userEvent.click(screen.getByRole('button', { name: /remove/i }))
    await userEvent.click(screen.getByRole('button', { name: /close panel/i }))
    expect(onMove).toHaveBeenCalledOnce()
    expect(onRemove).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows staffing and fires assign/unassign (M3)', async () => {
    const onAssign = vi.fn()
    const onUnassign = vi.fn()
    render(
      <SelectionPanel
        {...baseProps}
        staffing={{ workers: 1, capacity: 2, canAssign: true, onAssign, onUnassign }}
      />,
    )
    expect(screen.getByText('1/2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^assign worker$/i }))
    await userEvent.click(screen.getByRole('button', { name: /unassign worker/i }))
    expect(onAssign).toHaveBeenCalledOnce()
    expect(onUnassign).toHaveBeenCalledOnce()
  })

  it('disables assign when no idle citizen is available', () => {
    render(
      <SelectionPanel
        {...baseProps}
        staffing={{
          workers: 1,
          capacity: 2,
          canAssign: false,
          onAssign: () => {},
          onUnassign: () => {},
        }}
      />,
    )
    expect(screen.getByRole('button', { name: /^assign worker$/i })).toBeDisabled()
  })
})
