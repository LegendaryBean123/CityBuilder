// The window root (§9.5): the "smart" layer that pulls data via selectors, wires
// callbacks to intents, and starts/stops the runtime. Dumb components render the
// pixels; this file is the only UI place that knows the sim exists. For M1 there
// is one screen (the idle spine); the three-window frame arrives with the grid.

import { useEffect } from 'react'
import { LUMBER_CAMP, WOOD } from '../content'
import { dispatchIntent } from '../state/dispatch'
import { initGame, stopGame } from '../state/init'
import { registry } from '../state/runtime'
import {
  selectBuildingCount,
  selectCanAffordBuilding,
  selectResourceAmount,
  selectResourceCap,
  selectResourceRate,
} from '../state/selectors'
import { useGameStore } from '../state/stores/gameStore'
import { useUiStore } from '../state/stores/uiStore'
import { ActionButton } from '../ui/components/ActionButton'
import { ResourceReadout } from '../ui/components/ResourceReadout'
import { formatNumber } from '../utils/format'

const lumberCampCost = registry.getBuilding(LUMBER_CAMP).cost[WOOD]

export function GameScreen() {
  // Load save + offline catch-up, start the loop; tear down on unmount. The
  // `active` guard covers the case where init (async) resolves after the
  // component has already unmounted, so the loop never outlives the screen.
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

  const wood = useGameStore(selectResourceAmount(WOOD))
  const woodRate = useGameStore(selectResourceRate(WOOD))
  const woodCap = useGameStore(selectResourceCap(WOOD))
  const camps = useGameStore(selectBuildingCount(LUMBER_CAMP))
  const canAfford = useGameStore(selectCanAffordBuilding(LUMBER_CAMP))

  const welcomeBack = useUiStore((s) => s.welcomeBack)
  const dismissWelcomeBack = useUiStore((s) => s.dismissWelcomeBack)

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <header>
        <h1 className="text-2xl font-bold text-white">Idle City Builder</h1>
        <p className="text-sm text-slate-400">Tap to gather, then let the camp work.</p>
      </header>

      {welcomeBack && (welcomeBack.gained[WOOD] ?? 0) > 0 && (
        <div className="flex items-center justify-between rounded-lg bg-emerald-500/15 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
          <span>
            Welcome back! +{formatNumber(Math.floor(welcomeBack.gained[WOOD] ?? 0))} Wood while
            away.
          </span>
          <button
            type="button"
            onClick={dismissWelcomeBack}
            className="ml-3 text-emerald-400 hover:text-emerald-200"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      <ResourceReadout name="Wood" amount={wood} ratePerSec={woodRate} cap={woodCap} />

      <div className="flex flex-col gap-3">
        <ActionButton label="Gather Wood (+1)" onClick={() => dispatchIntent({ type: 'tap' })} />
        <ActionButton
          label={`Buy Lumber Camp (${lumberCampCost} Wood)`}
          variant="secondary"
          disabled={!canAfford}
          onClick={() => dispatchIntent({ type: 'buyBuilding', defId: LUMBER_CAMP })}
        />
      </div>

      <div className="text-sm text-slate-400">
        Lumber Camps: <span className="font-semibold text-slate-200">{camps}</span>
        {camps > 0 && <span> · producing {formatNumber(woodRate)} Wood/s</span>}
      </div>
    </main>
  )
}
