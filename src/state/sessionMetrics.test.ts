import { describe, it, expect, afterEach } from 'vitest'
import {
  resetSessionMetrics,
  startSessionMetrics,
  stopSessionMetrics,
  useSessionMetrics,
} from './sessionMetrics'
import { bus } from './runtime'

afterEach(() => stopSessionMetrics())

describe('session metrics (behavioral instrumentation, D7 subscriber)', () => {
  it('counts placements and rearrangements (moves) off the bus', () => {
    resetSessionMetrics()
    startSessionMetrics()
    bus.emitAll([{ type: 'buildingPlaced', defId: 'x', entityId: 'e', x: 0, y: 0 }])
    bus.emitAll([{ type: 'buildingMoved', entityId: 'e', x: 1, y: 1 }])
    bus.emitAll([{ type: 'buildingMoved', entityId: 'e', x: 2, y: 2 }])
    bus.emitAll([{ type: 'landExpanded', width: 10, height: 10 }])

    const m = useSessionMetrics.getState()
    expect(m.placements).toBe(1)
    expect(m.rearrangements).toBe(2) // the criterion-2 signal
    expect(m.expansions).toBe(1)
  })

  it('ignores non-behavioral events (e.g. production ticks)', () => {
    resetSessionMetrics()
    startSessionMetrics()
    bus.emitAll([{ type: 'resourceProduced', resourceId: 'wood', amount: 1 }])
    expect(useSessionMetrics.getState().placements).toBe(0)
  })

  it('stops counting after teardown', () => {
    resetSessionMetrics()
    startSessionMetrics()
    stopSessionMetrics()
    bus.emitAll([{ type: 'buildingMoved', entityId: 'e', x: 1, y: 1 }])
    expect(useSessionMetrics.getState().rearrangements).toBe(0)
  })
})
