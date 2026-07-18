// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ResourceReadout } from './ResourceReadout'

describe('<ResourceReadout>', () => {
  it('shows the amount (first render snaps to truth), rate, and cap', () => {
    render(<ResourceReadout name="Wood" amount={240} ratePerSec={1.5} cap={1000} />)
    expect(screen.getByText('240')).toBeInTheDocument()
    expect(screen.getByText('+1.5/s')).toBeInTheDocument()
    expect(screen.getByText(/cap 1,000/)).toBeInTheDocument()
  })

  it('renders a negative net rate (a deficit) with its sign', () => {
    render(<ResourceReadout name="Food" amount={0} ratePerSec={-0.3} cap={500} />)
    expect(screen.getByText('-0.3/s')).toBeInTheDocument()
  })
})
