// Dumb first-run coach-mark (§9.4): one compact, dismissible line teaching the
// current step of the Buy → Place → Staff loop. Props in, callback out — the step
// itself is derived by the sim (systems/onboarding), never decided here. Minimal
// interruption: it's a hint strip, not a modal, and the game stays fully playable.

import type { OnboardingStep } from '../../systems/onboarding/onboarding'

const STEP_ORDER: readonly OnboardingStep[] = ['gather', 'buy', 'place', 'staff']

const COPY: Record<OnboardingStep, { title: string; body: string }> = {
  gather: {
    title: 'Gather some Wood',
    body: 'Tap “Gather Wood” a few times until you can afford your first building.',
  },
  buy: {
    title: 'Buy a building',
    body: 'Buying adds it to your tray — it isn’t placed yet.',
  },
  place: {
    title: 'Place it on the board',
    body: 'Tap the building in your tray, then tap a grass tile. Next to forest gives a bonus.',
  },
  staff: {
    title: 'Staff it',
    body: 'Tap the building, then “+” to assign a worker. Unstaffed buildings produce nothing.',
  },
}

export interface OnboardingProps {
  readonly step: OnboardingStep
  readonly onSkip: () => void
}

export function Onboarding({ step, onSkip }: OnboardingProps) {
  const { title, body } = COPY[step]
  const index = STEP_ORDER.indexOf(step)
  return (
    <div
      className="flex items-start justify-between gap-3 rounded-lg bg-indigo-500/15 px-4 py-3 ring-1 ring-indigo-400/30"
      aria-label="Getting started"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-sm font-semibold text-indigo-100">
          <span
            aria-hidden
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-400/30 text-xs"
          >
            {index + 1}
          </span>
          {title}
          <span className="text-xs font-normal text-indigo-300/80">
            step {index + 1} of {STEP_ORDER.length}
          </span>
        </div>
        <p className="text-sm text-indigo-200/90">{body}</p>
      </div>
      <button
        type="button"
        onClick={onSkip}
        className="shrink-0 text-xs text-indigo-300 hover:text-indigo-100"
      >
        Skip
      </button>
    </div>
  )
}
