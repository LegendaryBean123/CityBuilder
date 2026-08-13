// The persistent HUD (§9.1, GDD §16) — the top bar that never unmounts.
//
// Its job is to carry *global* state so each window can stay focused on its one job. That is
// the core trick behind being minimal and legible at the same time (Risk 4): because era,
// resources, citizens, and the current bottleneck are always on screen, the City window doesn't
// have to re-display them and Manage doesn't have to be the only place they exist.
//
// Everything here is a curated summary, never the whole story: a resource chip shows amount and
// direction, and tapping it goes to the one place the full explanation lives (the Manage
// ledger). Depth is a tap away, not on screen by default.

import { useState } from 'react'
import { dispatchIntent } from '../../state/dispatch'
import { resetGame } from '../../state/init'
import {
  selectCanAdvanceEra,
  selectEraName,
  selectEraProgress,
  selectHousingCapacity,
  selectIdleCitizens,
  selectLedger,
  selectNextHintText,
  selectPopulation,
} from '../../state/selectors'
import { useGameStore } from '../../state/stores/gameStore'
import { useUiStore } from '../../state/stores/uiStore'
import { resourceIssue } from '../../systems/advisor/bottleneck'
import { FOOD, PLANKS, RESEARCH, STONE, TOOLS, WOOD } from '../../content'
import { ActionButton } from '../../ui/components/ActionButton'
import { CitizenBar } from '../../ui/components/CitizenBar'
import { EraPanel } from '../../ui/components/EraPanel'
import { ResourceChip } from '../../ui/components/ResourceChip'
import { formatCost, resourceName } from '../labels'

// The curated HUD set (GDD §16 — "a *curated* set of key resources, not all of them"): the M3
// raws plus the M7 refined goods and RP, so a player watches a whole chain at a glance. The
// full ledger — every resource, with caps and forecasts — is one tab away in Manage.
const HUD_RESOURCES: readonly string[] = [WOOD, FOOD, STONE, PLANKS, TOOLS, RESEARCH]

/** The era chip: names the age, flags a ready Advancement Project, and opens its panel. */
function EraToggleButton() {
  const toggle = useUiStore((s) => s.toggleEraPanel)
  const open = useUiStore((s) => s.eraPanelOpen)
  const eraName = useGameStore(selectEraName)
  const canAdvance = useGameStore(selectCanAdvanceEra)
  return (
    <ActionButton
      label={`${eraName}${open ? ' ▾' : ''}${canAdvance ? ' •' : ''}`}
      variant="secondary"
      onClick={toggle}
    />
  )
}

/** Smart wrapper: subscribes to the era progress view and dispatches the advance intent (M10). */
export function EraProjectPanel() {
  const era = useGameStore(selectEraProgress)
  const canAdvance = useGameStore(selectCanAdvanceEra)
  const close = useUiStore((s) => s.toggleEraPanel)
  return (
    <EraPanel
      era={era}
      canAdvance={canAdvance}
      formatCost={formatCost}
      onAdvance={() => dispatchIntent({ type: 'advanceEra' })}
      onClose={close}
    />
  )
}

/** Restarting wipes the save, so it is a two-step confirm rather than a single click. */
function RestartControl() {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="flex items-center gap-2">
      {confirming ? (
        <>
          <span className="rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-500/30">
            Restart from scratch? This erases your progress.
          </span>
          <ActionButton
            label="Restart"
            variant="secondary"
            onClick={() => {
              setConfirming(false)
              void resetGame()
            }}
          />
          <ActionButton label="Cancel" variant="secondary" onClick={() => setConfirming(false)} />
        </>
      ) : (
        <ActionButton label="Restart" variant="secondary" onClick={() => setConfirming(true)} />
      )}
    </div>
  )
}

export function Hud() {
  // One memoised read serves every chip: the ledger is computed once per store update and
  // shared with the switcher's issue badge, so six chips cost one derivation, not six.
  const ledger = useGameStore(selectLedger)
  const population = useGameStore(selectPopulation)
  const idle = useGameStore(selectIdleCitizens)
  const housing = useGameStore(selectHousingCapacity)
  // The always-available "what should I do next?" affordance (GDD Gap 6). A stable string, so
  // this re-renders only when the advice changes, not every tick.
  const hint = useGameStore(selectNextHintText)
  const jumpToResource = useUiStore((s) => s.jumpToResource)

  const byId = new Map(ledger.map((row) => [row.resourceId, row]))

  return (
    <header className="flex flex-col gap-3 rounded-xl bg-slate-900/95 p-3 ring-1 ring-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-white">Idle City Builder</h1>
        <div className="flex flex-wrap items-center gap-2">
          <EraToggleButton />
          <RestartControl />
        </div>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        {HUD_RESOURCES.map((id) => {
          const row = byId.get(id)
          if (!row) return null
          return (
            <button
              key={id}
              type="button"
              onClick={() => jumpToResource(id)}
              aria-label={`${resourceName(id)} — show breakdown`}
              className="rounded-lg text-left ring-1 ring-transparent transition hover:ring-white/20"
            >
              <ResourceChip
                name={resourceName(id)}
                amount={row.amount}
                ratePerSec={row.netRate}
                fillFraction={row.fillFraction}
                attention={resourceIssue(row) !== null}
              />
            </button>
          )
        })}
        <div className="min-w-[13rem] flex-1">
          <CitizenBar population={population} idle={idle} housingCapacity={housing} />
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-lg bg-sky-500/10 px-4 py-2 text-sm text-sky-200 ring-1 ring-sky-500/25">
        <span aria-hidden>💡</span>
        <span>{hint}</span>
      </div>
    </header>
  )
}
