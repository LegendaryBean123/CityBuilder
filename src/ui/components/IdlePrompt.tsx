// Dumb idle-citizen prompt (§9.3, M3): an obvious nudge shown only while idle
// citizens *and* open jobs both exist. The window root computes that condition from
// the citizens system and renders this; it disappears automatically when either
// runs out (fully staffed, or no idle citizens). Props in, no store access.

export interface IdlePromptProps {
  readonly idle: number
  readonly openJobs: number
}

export function IdlePrompt({ idle, openJobs }: IdlePromptProps) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg bg-amber-500/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-500/30"
    >
      <span aria-hidden>👋</span>
      <span>
        {idle} idle {idle === 1 ? 'citizen' : 'citizens'} — select a building and assign them to one
        of {openJobs} open {openJobs === 1 ? 'job' : 'jobs'}.
      </span>
    </div>
  )
}
