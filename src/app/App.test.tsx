import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import App from './App'

// UI smoke test (R4: "UI smoke-only"). It only proves the app mounts and renders
// without throwing — it deliberately does NOT test game logic. This establishes the
// pattern later real components copy; it is not meant to grow into deep UI coverage.
describe('App', () => {
  afterEach(cleanup)

  it('renders without crashing', () => {
    render(<App />)
    expect(screen.getByText('Idle City Builder')).toBeInTheDocument()
  })
})
