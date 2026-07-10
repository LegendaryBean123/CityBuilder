// Deterministic state hashing — the tool the determinism guarantee (R7) is proven
// with: same seed + same intent log ⇒ identical hash, twice. Pure and stable
// (key order can't affect the result), so it doubles as a debugging fingerprint.

/**
 * JSON stringify with object keys sorted recursively, so two structurally-equal
 * states serialize identically regardless of key insertion order. Arrays keep
 * their order (order is meaningful for entities, RNG draws, etc.).
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null'
  }
  if (Array.isArray(value)) {
    return '[' + value.map(stableStringify).join(',') + ']'
  }
  const keys = Object.keys(value as Record<string, unknown>).sort()
  const entries = keys.map(
    (k) => JSON.stringify(k) + ':' + stableStringify((value as Record<string, unknown>)[k]),
  )
  return '{' + entries.join(',') + '}'
}

/** FNV-1a 32-bit hash of a string — small, fast, dependency-free, good enough for equality fingerprints. */
export function hashString(str: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    // h *= 16777619 with 32-bit overflow, via the classic shift-and-add form.
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** Stable content-fingerprint of any serializable value. */
export function hashValue(value: unknown): string {
  return hashString(stableStringify(value))
}
