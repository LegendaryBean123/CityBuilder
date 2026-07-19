// Onboarding is a pure derivation over city state (M6), so it's tested like any sim
// selector: given a city, expect the step it teaches. No persistence, no cursor.

import { describe, it, expect } from 'vitest'
import { onboardingStep } from './onboarding'
import { createInitialCity } from '../sim/pipeline'
import { buildRegistry, LUMBER_CAMP, HOUSE, WOOD } from '../../content'
import type { CityState, EntityState } from '../../types/state'

const registry = buildRegistry()

const entity = (id: string, defId: string, workers = 0): EntityState => ({
  id,
  defId,
  position: { x: 0, y: 0 },
  workers,
})

/** A fresh city with an overridable wood balance (to cross the affordability gate). */
function city(overrides: Partial<CityState> = {}): CityState {
  const base = createInitialCity(registry, 1)
  return { ...base, ...overrides }
}

describe('onboardingStep (derived, stateless)', () => {
  it('teaches "gather" when nothing is owned and nothing is affordable', () => {
    expect(onboardingStep(city(), registry)).toBe('gather')
  })

  it('advances to "buy" once a building becomes affordable', () => {
    const funded = city({
      resources: {
        ...createInitialCity(registry, 1).resources,
        [WOOD]: { amount: 999, cap: 1000 },
      },
    })
    expect(onboardingStep(funded, registry)).toBe('buy')
  })

  it('teaches "place" when a building sits unplaced in inventory', () => {
    expect(onboardingStep(city({ inventory: { [LUMBER_CAMP]: 1 } }), registry)).toBe('place')
  })

  it('teaches "staff" when a staffable building is placed but unstaffed', () => {
    expect(onboardingStep(city({ entities: [entity('e1', LUMBER_CAMP, 0)] }), registry)).toBe(
      'staff',
    )
  })

  it('is done (null) once a placed producer is staffed', () => {
    expect(onboardingStep(city({ entities: [entity('e1', LUMBER_CAMP, 1)] }), registry)).toBeNull()
  })

  it('is done (null) when the only placed building has no worker slots (e.g. a House)', () => {
    // A House teaches nothing about staffing — don't strand the player on "staff".
    expect(onboardingStep(city({ entities: [entity('h1', HOUSE, 0)] }), registry)).toBeNull()
  })
})
