// Intents: the *only* write API into game state (§5.6). The UI never mutates the
// store directly — it dispatches these, which systems validate and apply during a
// tick. A single defined set of writes is what makes the sim testable and the
// replay deterministic (same seed + same intent log → same state). The spatial
// intents (place/move/remove/undo) are also the granularity for spatial-only
// undo (D5).

/** Manual gather: one tap yields Wood (GDD "Loop 0", the cold-start hook). */
export interface TapIntent {
  readonly type: 'tap'
}

/** Buy a building — credits inventory (purchase ≠ placement, §3.6). */
export interface BuyBuildingIntent {
  readonly type: 'buyBuilding'
  readonly defId: string
}

/** Place an owned (inventory) building onto a board tile. */
export interface PlaceBuildingIntent {
  readonly type: 'placeBuilding'
  readonly defId: string
  readonly x: number
  readonly y: number
}

/** Move a placed building to another tile (free relocation, D5). */
export interface MoveBuildingIntent {
  readonly type: 'moveBuilding'
  readonly entityId: string
  readonly x: number
  readonly y: number
}

/** Remove a placed building, returning it to inventory. */
export interface RemoveBuildingIntent {
  readonly type: 'removeBuilding'
  readonly entityId: string
}

/** Undo the most recent spatial op (place/move/remove) — spatial-only (D5). */
export interface UndoSpatialIntent {
  readonly type: 'undoSpatial'
}

/** Assign one idle citizen to a building's next open worker slot (M3). */
export interface AssignWorkerIntent {
  readonly type: 'assignWorker'
  readonly entityId: string
}

/** Free one worker from a building back to the idle pool (M3). */
export interface UnassignWorkerIntent {
  readonly type: 'unassignWorker'
  readonly entityId: string
}

/** Buy one land expansion, growing the board a step (M4, the "space brake"). */
export interface ExpandLandIntent {
  readonly type: 'expandLand'
}

/** Research a technology node (M9): debit its RP cost, add it to the unlocked set. */
export interface ResearchTechIntent {
  readonly type: 'researchTech'
  readonly techId: string
}

/**
 * Commission the Advancement Project (M10): pay the next era's resource basket and enter it.
 * A deliberate player act, not an automatic threshold — GDD §55 wants advancing to be an earned,
 * celebrated build. Being an intent also keeps it deterministic (it lives in the replayed intent
 * log, exactly like `researchTech`) and keeps an offline absence from silently re-writing the
 * ruleset under a returning player.
 */
export interface AdvanceEraIntent {
  readonly type: 'advanceEra'
}

export type Intent =
  | TapIntent
  | BuyBuildingIntent
  | PlaceBuildingIntent
  | MoveBuildingIntent
  | RemoveBuildingIntent
  | UndoSpatialIntent
  | AssignWorkerIntent
  | UnassignWorkerIntent
  | ExpandLandIntent
  | ResearchTechIntent
  | AdvanceEraIntent
