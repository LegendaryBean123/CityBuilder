// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { IdlePrompt } from './IdlePrompt'

describe('<IdlePrompt>', () => {
  it('nudges the player to assign idle citizens to open jobs', () => {
    render(<IdlePrompt idle={3} openJobs={2} />)
    expect(screen.getByRole('status')).toHaveTextContent(/3 idle citizens/i)
    expect(screen.getByRole('status')).toHaveTextContent(/2 open jobs/i)
  })

  it('uses singular wording for one citizen / one job', () => {
    render(<IdlePrompt idle={1} openJobs={1} />)
    expect(screen.getByRole('status')).toHaveTextContent(/1 idle citizen —/i)
    expect(screen.getByRole('status')).toHaveTextContent(/1 open job\./i)
  })
})
