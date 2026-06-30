import { describe, it, expect, beforeEach } from 'vitest'
import { useCounterStore } from './useCounterStore'

describe('useCounterStore', () => {
  beforeEach(() => {
    useCounterStore.getState().reset()
  })

  it('starts at zero', () => {
    expect(useCounterStore.getState().count).toBe(0)
  })

  it('increments the count', () => {
    useCounterStore.getState().increment()
    useCounterStore.getState().increment()
    expect(useCounterStore.getState().count).toBe(2)
  })
})
