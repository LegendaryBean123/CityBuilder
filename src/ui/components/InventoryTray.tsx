// Dumb inventory tray (§9.4): the bought-but-unplaced buildings. Clicking an item
// arms it for placement (the window root dispatches the actual placeBuilding intent
// on the next board click). Props in, callbacks out.

export interface InventoryItemView {
  readonly defId: string
  readonly name: string
  readonly count: number
}

export interface InventoryTrayProps {
  readonly items: ReadonlyArray<InventoryItemView>
  /** The def currently armed for placement, or null. */
  readonly armedDefId: string | null
  readonly onArm: (defId: string) => void
}

export function InventoryTray({ items, armedDefId, onArm }: InventoryTrayProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg bg-slate-800/60 px-4 py-3 text-sm text-slate-400 ring-1 ring-white/10">
        Inventory empty — buy a building to place it.
      </div>
    )
  }
  return (
    <div className="flex flex-wrap gap-2" aria-label="Inventory">
      {items.map((item) => {
        const armed = item.defId === armedDefId
        return (
          <button
            key={item.defId}
            type="button"
            onClick={() => onArm(item.defId)}
            aria-pressed={armed}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition ${
              armed
                ? 'bg-amber-400 text-slate-900 ring-amber-300'
                : 'bg-slate-700 text-slate-100 ring-white/10 hover:bg-slate-600'
            }`}
          >
            {item.name} ×{item.count}
          </button>
        )
      })}
    </div>
  )
}
