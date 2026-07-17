// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SelectionPanel } from './SelectionPanel'

const baseProps = {
  name: 'Lumber Camp',
  position: { x: 1, y: 1 },
  terrain: 'grass',
  production: [
    {
      resource: 'Wood',
      base: 1,
      effective: 1.4,
      bonuses: [{ label: 'forest', percent: 0.4 }],
    },
  ],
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
})
