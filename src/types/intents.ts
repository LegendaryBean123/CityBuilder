// Intents: the *only* write API into game state (§5.6). The UI never mutates the
// store directly — it dispatches these, which systems validate and apply during a
// tick. A single defined set of writes is what makes the sim testable and the
// replay deterministic (same seed + same intent log → same state).

/** Manual gather: one tap yields Wood (GDD "Loop 0", the cold-start hook). */
export interface TapIntent {
  readonly type: 'tap'
}

/** Buy an auto-producer. In M1 it is auto-placed (no grid); M2 routes it to inventory. */
export interface BuyBuildingIntent {
  readonly type: 'buyBuilding'
  readonly defId: string
}

export type Intent = TapIntent | BuyBuildingIntent
