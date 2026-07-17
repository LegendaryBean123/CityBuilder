// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InventoryTray } from './InventoryTray'

describe('<InventoryTray>', () => {
  it('shows an empty hint when there is nothing to place', () => {
    render(<InventoryTray items={[]} armedDefId={null} onArm={() => {}} />)
    expect(screen.getByText(/inventory empty/i)).toBeInTheDocument()
  })

  it('renders each item with its count and arms it on click', async () => {
    const onArm = vi.fn()
    render(
      <InventoryTray
        items={[{ defId: 'lumber_camp', name: 'Lumber Camp', count: 2 }]}
        armedDefId={null}
        onArm={onArm}
      />,
    )
    const button = screen.getByRole('button', { name: /Lumber Camp ×2/i })
    await userEvent.click(button)
    expect(onArm).toHaveBeenCalledWith('lumber_camp')
  })

  it('marks the armed item pressed', () => {
    render(
      <InventoryTray
        items={[{ defId: 'lumber_camp', name: 'Lumber Camp', count: 1 }]}
        armedDefId="lumber_camp"
        onArm={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: /Lumber Camp/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
