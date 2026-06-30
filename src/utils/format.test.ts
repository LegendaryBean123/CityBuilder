import { describe, it, expect } from 'vitest'
import { formatNumber } from './format'

describe('formatNumber', () => {
  it('adds thousands separators', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
  })

  it('leaves small numbers unchanged', () => {
    expect(formatNumber(42)).toBe('42')
  })
})
