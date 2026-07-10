// Dumb presentational button (§9.4): props in, callback out. No game logic.

export interface ActionButtonProps {
  readonly label: string
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly variant?: 'primary' | 'secondary'
}

export function ActionButton({
  label,
  onClick,
  disabled = false,
  variant = 'primary',
}: ActionButtonProps) {
  const palette =
    variant === 'primary'
      ? 'bg-emerald-500 text-slate-900 hover:bg-emerald-400'
      : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-5 py-3 font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${palette}`}
    >
      {label}
    </button>
  )
}
