import { describe, it, expect, vi } from 'vitest'
import { createEventBus } from './eventBus'
import type { SimEvent } from '../../types/events'

const gathered: SimEvent = { type: 'resourceGathered', resourceId: 'wood', amount: 1 }

describe('event bus', () => {
  it('delivers an emitted event to a subscriber', () => {
    const bus = createEventBus()
    const handler = vi.fn()
    bus.subscribe(handler)
    bus.emit(gathered)
    expect(handler).toHaveBeenCalledWith(gathered)
  })

  it('delivers to every subscriber in registration order', () => {
    const bus = createEventBus()
    const calls: string[] = []
    bus.subscribe(() => calls.push('a'))
    bus.subscribe(() => calls.push('b'))
    bus.emit(gathered)
    expect(calls).toEqual(['a', 'b'])
  })

  it('stops delivering after unsubscribe', () => {
    const bus = createEventBus()
    const handler = vi.fn()
    const off = bus.subscribe(handler)
    off()
    bus.emit(gathered)
    expect(handler).not.toHaveBeenCalled()
  })

  it('emitAll delivers a batch in order', () => {
    const bus = createEventBus()
    const seen: number[] = []
    bus.subscribe((e) => {
      if (e.type === 'resourceProduced') seen.push(e.amount)
    })
    bus.emitAll([
      { type: 'resourceProduced', resourceId: 'wood', amount: 1 },
      { type: 'resourceProduced', resourceId: 'wood', amount: 2 },
    ])
    expect(seen).toEqual([1, 2])
  })
})
