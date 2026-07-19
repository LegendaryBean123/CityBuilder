// Presentation-only number interpolation (§7.3): ease a *displayed* value toward the
// sim's truth. Animation chases state, never owns it — so it degrades gracefully.
// The first render shows the exact target (correct for smoke tests / SSR), subsequent
// changes ease over ~durationMs, and every animation lands *exactly* on target, so the
// big simultaneous jumps after offline catch-up snap correctly rather than drifting.
// Honors prefers-reduced-motion and any environment without requestAnimationFrame.

import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Ease `display` toward `target`; returns the current displayed value each frame. */
export function useAnimatedNumber(target: number, durationMs = 500): number {
  const [display, setDisplay] = useState(target)
  // Mirrors the latest displayed value without re-triggering the effect, so a target
  // change mid-flight eases from where the animation currently is.
  const currentRef = useRef(target)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const from = currentRef.current
    if (from === target) return

    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      currentRef.current = target
      setDisplay(target)
      return
    }

    let start = 0
    const step = (ts: number): void => {
      if (start === 0) start = ts
      const t = Math.min(1, (ts - start) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3) // easeOutCubic
      const value = t < 1 ? from + (target - from) * eased : target
      currentRef.current = value
      setDisplay(value)
      if (t < 1) rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [target, durationMs])

  return display
}
