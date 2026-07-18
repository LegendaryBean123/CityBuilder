// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SessionMetrics } from './SessionMetrics'

describe('<SessionMetrics>', () => {
  it('surfaces the session behavior counts, rearranges first', () => {
    render(
      <SessionMetrics
        placements={4}
        rearrangements={7}
        removals={1}
        purchases={5}
        expansions={2}
        minutes={12}
      />,
    )
    expect(screen.getByText('rearranges')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByLabelText(/playtest session/i)).toBeInTheDocument()
  })
})
