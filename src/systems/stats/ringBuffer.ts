// A fixed-capacity ring buffer (D3): keep the most recent N items, silently dropping the
// oldest as new ones arrive. This is the transient half of the stats backbone — recent
// samples for live graphs — so it is deliberately *bounded* (fixed memory, no unbounded
// log) and never persisted.
//
// Implemented as a small immutable value (capacity + an items array held oldest→newest,
// length ≤ capacity). Immutability makes it trivial to hold in a store and to test
// (given a ring + a push → expect these items), and structural: each push returns a new
// ring, so a reference change is a real change. Ordering is insertion order — deterministic,
// which is what makes graphs and the recent-activity feed reproducible. Capacity is small
// and fixed, so the copy-on-push is effectively O(1) in practice while staying pure.

/** An immutable fixed-capacity ring buffer, items ordered oldest → newest, length ≤ capacity. */
export interface RingBuffer<T> {
  readonly capacity: number
  readonly items: readonly T[]
}

/** An empty ring bounded to `capacity` items (must be ≥ 1). */
export function createRing<T>(capacity: number): RingBuffer<T> {
  if (capacity < 1) throw new Error(`ring capacity must be >= 1, got ${capacity}`)
  return { capacity, items: [] }
}

/**
 * Append `item` as the newest entry. Once full, the oldest entry is discarded so length never
 * exceeds `capacity` — the bound that keeps memory fixed. Returns a new ring (the input is
 * untouched).
 */
export function ringPush<T>(ring: RingBuffer<T>, item: T): RingBuffer<T> {
  const next = ring.items.length >= ring.capacity ? ring.items.slice(1) : ring.items.slice()
  next.push(item)
  return { capacity: ring.capacity, items: next }
}

/** The items, oldest → newest. Shared reference — treat as read-only. */
export function ringItems<T>(ring: RingBuffer<T>): readonly T[] {
  return ring.items
}

/** Current number of items held (0 … capacity). */
export function ringSize<T>(ring: RingBuffer<T>): number {
  return ring.items.length
}

/** The newest item, or undefined when empty. */
export function ringLast<T>(ring: RingBuffer<T>): T | undefined {
  return ring.items[ring.items.length - 1]
}
