/** Format a number with locale thousands separators (e.g. 1234567 -> "1,234,567"). */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}
