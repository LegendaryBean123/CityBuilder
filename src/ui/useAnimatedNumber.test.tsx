// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useAnimatedNumber } from './useAnimatedNumber'

/** Force prefers-reduced-motion to a given value for the duration of a test. */
function setReducedMotion(matches: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => vi.unstubAllGlobals())

describe('useAnimatedNumber', () => {
  it('returns the exact target on first render (snapshot-safe)', () => {
    const { result } = renderHook(() => useAnimatedNumber(42))
    expect(result.current).toBe(42)
  })

  it('snaps straight to the target under prefers-reduced-motion', async () => {
    setReducedMotion(true)
    const { result, rerender } = renderHook(({ t }) => useAnimatedNumber(t), {
      initialProps: { t: 0 },
    })
    rerender({ t: 100 })
    await waitFor(() => expect(result.current).toBe(100))
  })

  it('eventually lands exactly on the target when animating', async () => {
    setReducedMotion(false)
    const { result, rerender } = renderHook(({ t }) => useAnimatedNumber(t, 20), {
      initialProps: { t: 0 },
    })
    rerender({ t: 1000 })
    // Whatever the eased path, it must converge on truth (offline-catchup snap).
    await waitFor(() => expect(result.current).toBe(1000), { timeout: 1000 })
  })
})
