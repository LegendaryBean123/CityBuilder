// Dumb window switcher (§9.1/§9.2, M11): the three tabs of the persistent frame. Props in,
// callback out — it knows nothing about what a window contains.
//
// Badges are the reason the switcher is more than navigation: they let a window ask for
// attention while the player is somewhere else (GDD §16 — unplaced buildings call from City,
// problems call from Manage), which is what stops the three windows feeling like three
// unrelated screens. A badge is always a *count of something actionable*, never decoration.

export interface WindowTabView {
  readonly id: string
  readonly label: string
  readonly icon: string
  /** Actionable count; 0 or absent shows no badge. */
  readonly badge?: number
  /** Whether the badge means "a problem" (amber) rather than "something waiting" (teal). */
  readonly badgeIsIssue?: boolean
}

export interface WindowSwitcherProps {
  readonly tabs: ReadonlyArray<WindowTabView>
  readonly activeId: string
  readonly onSelect: (id: string) => void
}

export function WindowSwitcher({ tabs, activeId, onSelect }: WindowSwitcherProps) {
  return (
    <nav
      aria-label="Windows"
      className="flex items-stretch gap-1 rounded-xl bg-slate-900/95 p-1 ring-1 ring-white/10"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId
        const badge = tab.badge ?? 0
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={
              badge > 0
                ? `${tab.label} — ${badge} ${tab.badgeIsIssue ? 'needing attention' : 'waiting'}`
                : tab.label
            }
            onClick={() => onSelect(tab.id)}
            className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              active
                ? 'bg-slate-700 text-white ring-1 ring-white/15'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <span aria-hidden>{tab.icon}</span>
            <span>{tab.label}</span>
            {badge > 0 && (
              <span
                aria-hidden
                className={`ml-0.5 min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  tab.badgeIsIssue
                    ? 'bg-amber-500/90 text-slate-900'
                    : 'bg-emerald-500/90 text-slate-900'
                }`}
              >
                {badge}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
