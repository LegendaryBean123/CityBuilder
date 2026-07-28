// Tech modifier source (M9): the seam by which a *modifier node* reshapes the economy. Exactly
// like terrain adjacency (D11), the market aura (D14), and staffing (P1), it is a pure function
// returning `Modifier[]` for one producer — but unlike those it is *placement-agnostic*: it
// ignores where the building sits and keys only on what it produces and the city's unlocked
// tech. Spread into `producerModifiers`, its `type:'tech'` contributions compose multiplicatively
// across the D4 stack with the placement bonuses (§3.13: "adding a global effect = adding a
// modifier source").
//
// Granularity is deliberately *per producer* (which buildings), not per flow: a matched producer
// scales its whole recipe — inputs and outputs together — so the M7 recipe-ratio invariant holds
// (D23). A "+30% Tools" tech therefore makes a Tool factory run 30% harder (drawing 30% more
// inputs), never conjuring free output.

import type { CityState, EntityState } from '../../types/state'
import type { ContentRegistry } from '../../engine/registry/registry'
import type { TechModifierTarget } from '../../types/content'
import type { Modifier } from '../../engine/modifiers/modifierStack'

/** Distinct modifier `type` so tech bonuses sum among themselves then multiply across the stack (D4). */
export const TECH_MODIFIER_TYPE = 'tech'

/** Whether a modifier target applies to a producer that outputs `outputs`. */
function targetMatches(target: TechModifierTarget, outputs: ReadonlySet<string>): boolean {
  switch (target.kind) {
    case 'allProduction':
      return true
    case 'producesResource':
      return outputs.has(target.resourceId)
    default: {
      const _never: never = target
      return _never
    }
  }
}

/**
 * The tech-derived percent modifiers acting on one producer, given the run's unlocked nodes.
 * Empty for a non-producer (House/Market) or when nothing unlocked targets it. Reads only
 * `city.research` + the def's outputs, so it is a pure `(map, entities, research)` function —
 * see the memo-key note in `production.ts`.
 */
export function techModifiers(
  entity: EntityState,
  city: CityState,
  registry: ContentRegistry,
): Modifier[] {
  if (city.research.unlocked.length === 0) return []

  const def = registry.findBuilding(entity.defId)
  if (!def) return []

  const outputs = new Set<string>()
  for (const component of def.components) {
    if (component.kind === 'producer') {
      for (const flow of component.outputs) outputs.add(flow.resourceId)
    }
  }
  if (outputs.size === 0) return [] // nothing to boost (no production component)

  const modifiers: Modifier[] = []
  for (const techId of city.research.unlocked) {
    const tech = registry.findTech(techId)
    if (!tech?.modifiers) continue
    for (const mod of tech.modifiers) {
      if (targetMatches(mod.target, outputs)) {
        modifiers.push({
          type: TECH_MODIFIER_TYPE,
          op: 'percent',
          value: mod.percent,
          source: techId,
        })
      }
    }
  }
  return modifiers
}
