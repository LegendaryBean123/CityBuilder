// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from './Onboarding'

describe('<Onboarding>', () => {
  it('teaches the current step with a progress indicator', () => {
    render(<Onboarding step="place" onSkip={() => {}} />)
    expect(screen.getByText(/Place it on the board/i)).toBeInTheDocument()
    expect(screen.getByText(/step 3 of 4/i)).toBeInTheDocument()
  })

  it('fires onSkip when dismissed', async () => {
    const onSkip = vi.fn()
    render(<Onboarding step="buy" onSkip={onSkip} />)
    await userEvent.click(screen.getByRole('button', { name: /skip/i }))
    expect(onSkip).toHaveBeenCalledOnce()
  })
})
