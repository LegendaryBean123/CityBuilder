// The persistent frame (§9.1, GDD §16) — one shell, three swappable canvases.
//
// This file owns the *frame*, not a screen: the session lifecycle, the always-on HUD, the
// notifications that belong to no single window (onboarding, era advance, welcome back), and
// the window switcher. The windows themselves live in `app/windows/` and are swapped in place,
// so the HUD never unmounts and the player never feels they left the game to visit a menu.
//
// Before M11 this was a single scrolling column holding all three windows' contents at once.
// Splitting it is what makes the dense Manage dashboard possible without the other two screens
// becoming denser: each window can now show only its own job, because the frame carries the
// global state (§9.6 — clean defaults, depth on intent).

import { useEffect, useMemo } from 'react'
import { initGame, stopGame } from '../state/init'
import { selectInventory, selectIssueCount } from '../state/selectors'
import { useGameStore } from '../state/stores/gameStore'
import { useUiStore, type GameWindow } from '../state/stores/uiStore'
import { selectOnboardingStep } from '../state/selectors'
import { Onboarding } from '../ui/components/Onboarding'
import { SessionMetrics } from '../ui/components/SessionMetrics'
import { WindowSwitcher, type WindowTabView } from '../ui/components/WindowSwitcher'
import { useSessionMetrics } from '../state/sessionMetrics'
import { formatNumber } from '../utils/format'
import { Hud, EraProjectPanel } from './layout/Hud'
import { BuildWindow } from './windows/BuildWindow'
import { CityWindow } from './windows/CityWindow'
import { ManageWindow } from './windows/ManageWindow'
import { buildingName, resourceName } from './labels'

/** Format an away-duration in seconds as a compact "3h 12m" / "5m" / "40s" label. */
function formatAway(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`
  if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`
  return `${s}s`
}

// Playtest instrumentation is opt-in via `?playtest` so the default build stays clean
// (Checkpoint A: observe behaviour on a shared build without cluttering everyone's UI).
const PLAYTEST_MODE =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('playtest')

/** The `?playtest` session-metrics footer (behavioral observation), or nothing by default. */
function SessionMetricsFooter() {
  const m = useSessionMetrics()
  const minutes = Math.max(0, Math.floor((Date.now() - m.startedAt) / 60000))
  return (
    <SessionMetrics
      placements={m.placements}
      rearrangements={m.rearrangements}
      removals={m.removals}
      purchases={m.purchases}
      expansions={m.expansions}
      minutes={minutes}
    />
  )
}

/** The era-advance celebration — a read-only bus subscriber's echo, never a mechanism (M10). */
function EraBanner() {
  const eraAdvancedTo = useUiStore((s) => s.eraAdvancedTo)
  const dismiss = useUiStore((s) => s.dismissEraAdvanced)
  if (!eraAdvancedTo) return null
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg bg-amber-500/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
      <span>
        🏛️ A new era begins: <strong>{eraAdvancedTo}</strong>. New buildings are available — and the
        board scores differently now, so it&apos;s worth a fresh look at your layout.
      </span>
      <button
        type="button"
        onClick={dismiss}
        className="text-amber-400 hover:text-amber-200"
        aria-label="Dismiss era notice"
      >
        ✕
      </button>
    </div>
  )
}

/** "What happened while you were away" — derived purely from the offline replay result (M5). */
function WelcomeBackBanner() {
  const welcomeBack = useUiStore((s) => s.welcomeBack)
  const dismiss = useUiStore((s) => s.dismissWelcomeBack)

  const view = useMemo(() => {
    if (!welcomeBack) return null
    const changes = Object.entries(welcomeBack.gained)
      .filter(([, v]) => Math.abs(v) >= 0.5)
      .map(([id, v]) => `${v > 0 ? '+' : ''}${formatNumber(Math.floor(v))} ${resourceName(id)}`)
    if (welcomeBack.populationDelta !== 0) {
      const d = welcomeBack.populationDelta
      changes.push(`${d > 0 ? '+' : ''}${d} ${Math.abs(d) === 1 ? 'citizen' : 'citizens'}`)
    }
    return {
      away: formatAway(welcomeBack.awaySeconds),
      capped: welcomeBack.capped,
      changesLine: changes.length > 0 ? `${changes.join(', ')} while away.` : null,
      unlocked: welcomeBack.unlockedDefIds.map(buildingName),
    }
  }, [welcomeBack])

  if (!welcomeBack || welcomeBack.ticks === 0 || !view) return null
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg bg-emerald-500/15 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
      <div className="flex flex-col gap-1">
        <span>
          Welcome back! You were away {view.away}.{' '}
          {view.changesLine ?? 'Nothing changed while away.'}
        </span>
        {view.unlocked.length > 0 && (
          <span className="text-emerald-200">
            🔓 Unlocked while away: {view.unlocked.join(', ')}
          </span>
        )}
        {view.capped && (
          <span className="text-emerald-400/80">(Offline progress is capped at 4 hours.)</span>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="text-emerald-400 hover:text-emerald-200"
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  )
}

/** Total unplaced buildings — the City tab's "something to place" badge. */
function useUnplacedCount(): number {
  const inventory = useGameStore(selectInventory)
  let n = 0
  for (const count of Object.values(inventory)) n += count
  return n
}

const WINDOWS: Record<GameWindow, () => JSX.Element> = {
  build: BuildWindow,
  manage: ManageWindow,
  city: CityWindow,
}

export function GameScreen() {
  useEffect(() => {
    let active = true
    void initGame().then(() => {
      if (!active) stopGame()
    })
    return () => {
      active = false
      stopGame()
    }
  }, [])

  const activeWindow = useUiStore((s) => s.activeWindow)
  const setActiveWindow = useUiStore((s) => s.setActiveWindow)
  const eraPanelOpen = useUiStore((s) => s.eraPanelOpen)

  // First-run onboarding (M6): a derived step (null once the loop is learned), plus an
  // ephemeral session dismissal so a returning player isn't re-taught.
  const onboardingStepId = useGameStore(selectOnboardingStep)
  const onboardingDismissed = useUiStore((s) => s.onboardingDismissed)
  const dismissOnboarding = useUiStore((s) => s.dismissOnboarding)

  // Attention badges (GDD §16): a window may ask for attention while the player is elsewhere.
  // Both counts are the *same* derivations their windows render, so a badge can never advertise
  // a problem the window won't show.
  const unplaced = useUnplacedCount()
  const issues = useGameStore(selectIssueCount)

  const tabs: WindowTabView[] = [
    { id: 'build', label: 'Build', icon: '🏗' },
    { id: 'manage', label: 'Manage', icon: '📊', badge: issues, badgeIsIssue: true },
    { id: 'city', label: 'City', icon: '🏙', badge: unplaced },
  ]

  const ActiveCanvas = WINDOWS[activeWindow]

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-3 px-4 py-4">
      <Hud />

      {onboardingStepId && !onboardingDismissed && (
        <Onboarding step={onboardingStepId} onSkip={dismissOnboarding} />
      )}
      <EraBanner />
      <WelcomeBackBanner />
      {eraPanelOpen && <EraProjectPanel />}

      <div className="flex-1">
        <ActiveCanvas />
      </div>

      <div className="sticky bottom-2 z-10">
        <WindowSwitcher
          tabs={tabs}
          activeId={activeWindow}
          onSelect={(id) => setActiveWindow(id as GameWindow)}
        />
      </div>

      {PLAYTEST_MODE && <SessionMetricsFooter />}
    </main>
  )
}
