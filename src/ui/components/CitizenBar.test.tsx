// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CitizenBar } from './CitizenBar'

describe('<CitizenBar>', () => {
  it('shows population, idle, and housing usage', () => {
    render(<CitizenBar population={5} idle={2} housingCapacity={8} />)
    expect(screen.getByLabelText('Citizens')).toBeInTheDocument()
    expect(screen.getByText('5/8')).toBeInTheDocument() // housing usage
    expect(screen.getByText('2')).toBeInTheDocument() // idle
  })
})
