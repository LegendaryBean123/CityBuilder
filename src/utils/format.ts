/** Format a number with locale thousands separators (e.g. 1234567 -> "1,234,567"). */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

/**
 * A compact one-unit duration for forecasts ("45s", "4m", "2h") — the Manage ledger's
 * time-to-full/empty label (M11). Deliberately approximate: the player wants to know "am I
 * about to run out?", not read a stopwatch, and a single rounded unit stays legible while the
 * underlying float jitters every tick.
 *
 * Anything beyond a day clamps to ">24h": past that horizon the estimate is meaningless (the
 * economy will have changed many times over), and a precise figure would imply a confidence
 * the forecast does not have.
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—'
  const whole = Math.round(seconds)
  if (whole < 60) return `${Math.max(1, whole)}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(seconds / 3600)
  return hours > 24 ? '>24h' : `${hours}h`
}
