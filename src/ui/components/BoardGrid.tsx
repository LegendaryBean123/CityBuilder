// Dumb board renderer (§9.4): props in, callbacks out — no store access, no game
// logic. It paints terrain, draws placed buildings, highlights the selection, and
// shows the placement ghost (validity + live adjacency forecast) on the hovered
// tile. The window root decides what a tile click *means*; this only reports which
// tile was clicked/entered.

export interface BoardTileView {
  readonly x: number
  readonly y: number
  readonly terrain: string
  /** Marker label for an entity on this tile (e.g. its initial), if occupied. */
  readonly marker?: string
  readonly entityId?: string
}

export interface BoardGridProps {
  readonly width: number
  readonly tiles: ReadonlyArray<BoardTileView>
  readonly selectedEntityId: string | null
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
            {tile.marker && <span className="text-slate-100">{tile.marker}</span>}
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
