// Modifier stack (D4) — every computed number flows through here, traceably.
// This is the single most important extensibility mechanism for an idle game:
// a new "thing that changes a number" (adjacency, tech, happiness, weather,
// prestige) is a new modifier *source*, never an edit to a rate formula.
//
// Composition rule (D4): additive within a type, then multiplicative across
// types. Same-type bonuses sum into one factor; the per-type factors multiply.
//   final = (base + Σ flat) × (1 + Σ typeA%) × (1 + Σ typeB%) × …
// This is order-independent within a type, resists runaway compounding (you
// can't stack twenty independent ×1.1s), and yields a clean breakdown.
//
// M1 rides this seam but registers no sources yet (production has no adjacency/
// tech), so `applyModifiers(base, [])` === base. The stack is proven by unit
// test; features are deferred (MVP: "modifier stack, trivial at first").

/** How a modifier combines. */
export type ModifierOp =
  | 'flat' // absolute amount added to the base, before any multipliers
  | 'percent' // fractional bonus (0.2 = +20%), additive within its `type`

/**
 * One contribution to a computed number. `type` groups percents for the
 * additive-within-type rule; `source` is for the (future) legibility breakdown.
 */
export interface Modifier {
  readonly type: string
  readonly op: ModifierOp
  readonly value: number
  readonly source?: string
}

/** Compute the final value from a base and a set of modifier contributions (D4). */
export function applyModifiers(base: number, modifiers: readonly Modifier[]): number {
  let flat = 0
  const percentByType = new Map<string, number>()

  for (const mod of modifiers) {
    if (mod.op === 'flat') {
      flat += mod.value
    } else {
      percentByType.set(mod.type, (percentByType.get(mod.type) ?? 0) + mod.value)
    }
  }

  let result = base + flat
  for (const sum of percentByType.values()) {
    result *= 1 + sum
  }
  return result
}
