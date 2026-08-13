import { describe, it, expect } from 'vitest'
import { formatDuration, formatNumber } from './format'

describe('formatNumber', () => {
  it('adds thousands separators', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
  })

  it('leaves small numbers unchanged', () => {
    expect(formatNumber(42)).toBe('42')
  })
})

describe('formatDuration', () => {
  it('shows seconds, minutes, then hours as the span grows', () => {
    expect(formatDuration(45)).toBe('45s')
    expect(formatDuration(240)).toBe('4m')
    expect(formatDuration(7200)).toBe('2h')
  })

  it('carries cleanly across each unit boundary', () => {
    // 59.9s must not render as "60s", and 3599s must not render as "60m".
    expect(formatDuration(59.9)).toBe('1m')
    expect(formatDuration(3599)).toBe('1h')
  })

  it('never rounds a live forecast down to nothing', () => {
    expect(formatDuration(0.4)).toBe('1s')
  })

  it('clamps beyond a day, where the estimate stops meaning anything', () => {
    expect(formatDuration(86400)).toBe('24h')
    expect(formatDuration(86400 * 5)).toBe('>24h')
  })

  it('renders a non-forecast as a dash rather than NaN', () => {
    expect(formatDuration(Infinity)).toBe('—')
    expect(formatDuration(-1)).toBe('—')
  })
})
