// Dumb board renderer (§9.4): props in, callbacks out — no store access, no game
// logic. It paints terrain, draws placed buildings, highlights the selection, and
// shows the placement ghost (validity + live adjacency forecast) on the hovered
// tile. The window root decides what a tile click *means*; this only reports which
// tile was clicked/entered. Motion here is pure presentation feedback (§7.3): a
// placement pop and a subtle "working" pulse — never the source of any truth.

import { motion } from 'motion/react'

export interface BoardTileView {
  readonly x: number
  readonly y: number
  readonly terrain: string
  /** Marker label for an entity on this tile (e.g. its initial), if occupied. */
  readonly marker?: string
  readonly entityId?: string
  /** The building on this tile is staffed and producing — drives the ambient "working" pulse. */
  readonly active?: boolean
}

/** A placed building's marker: pops in on placement, then breathes gently while working. */
function BuildingMarker({ label, active }: { readonly label: string; readonly active: boolean }) {
  return (
    <motion.span
      className="relative text-slate-100"
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
    >
      {label}
      {active && (
        <motion.span
          aria-hidden
          className="absolute -right-1.5 -top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-300"
          animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.1, 0.85] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
    </motion.span>
  )
}

export interface BoardGridProps {
  readonly width: number
  readonly tiles: ReadonlyArray<BoardTileView>
  readonly selectedEntityId: string | null
  /**
   * A building to flash after a cross-window jump (M11), or null. Presentation only, and
   * distinct from selection: selection persists while the player works, the flash is a
   * one-second "it's over here" that fades. Without it, arriving from a Manage row on a
   * 256-tile board means hunting for the thing you just clicked.
   */
  readonly highlightedEntityId?: string | null
  /** The hovered tile while arming a place/move, or null. */
  readonly previewAt: { readonly x: number; readonly y: number } | null
  readonly previewValid: boolean
  /** Small forecast badge shown on the ghost, e.g. "+40%". */
  readonly previewLabel?: string
  readonly onTileEnter: (x: number, y: number) => void
  readonly onTileLeave: () => void
  readonly onTileClick: (x: number, y: number) => void
}

// Presentational only: the view's colour language for each terrain (not game logic).
const TERRAIN_CLASS: Record<string, string> = {
  grass: 'bg-emerald-900/40',
  forest: 'bg-emerald-600/70',
  water: 'bg-sky-700/60',
  rock: 'bg-stone-500/60',
}

export function BoardGrid({
  width,
  tiles,
  selectedEntityId,
  highlightedEntityId = null,
  previewAt,
  previewValid,
  previewLabel,
  onTileEnter,
  onTileLeave,
  onTileClick,
}: BoardGridProps) {
  return (
    <div
      className="grid gap-0.5 rounded-lg bg-slate-950/40 p-1"
      style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))` }}
      onPointerLeave={onTileLeave}
      role="grid"
      aria-label="City board"
    >
      {tiles.map((tile) => {
        const isPreview = previewAt?.x === tile.x && previewAt?.y === tile.y
        const isSelected = tile.entityId != null && tile.entityId === selectedEntityId
        const isHighlighted = tile.entityId != null && tile.entityId === highlightedEntityId
        const terrainClass = TERRAIN_CLASS[tile.terrain] ?? 'bg-slate-800'
        return (
          <button
            key={`${tile.x},${tile.y}`}
            type="button"
            role="gridcell"
            aria-label={`Tile ${tile.x},${tile.y} ${tile.terrain}${tile.entityId ? ' occupied' : ''}`}
            onPointerEnter={() => onTileEnter(tile.x, tile.y)}
            onClick={() => onTileClick(tile.x, tile.y)}
            className={`relative flex aspect-square items-center justify-center text-xs font-bold transition ${terrainClass} ${
              isSelected ? 'ring-2 ring-amber-300' : 'ring-1 ring-black/20'
            } hover:brightness-125`}
          >
            {isHighlighted && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-sm ring-2 ring-sky-300"
                initial={{ opacity: 0.9 }}
                animate={{ opacity: [0.9, 0.2, 0.9] }}
                transition={{ duration: 0.5, repeat: 1, ease: 'easeInOut' }}
              />
            )}
            {tile.marker && <BuildingMarker label={tile.marker} active={tile.active ?? false} />}
            {isPreview && (
              <span
                className={`absolute inset-0 flex items-center justify-center rounded-sm text-[10px] ${
                  previewValid
                    ? 'bg-emerald-400/40 ring-2 ring-emerald-300'
                    : 'bg-red-500/40 ring-2 ring-red-400'
                }`}
              >
                {previewValid ? previewLabel : '✕'}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
