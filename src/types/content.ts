// Content definitions (D6): immutable, shipped *templates* for a kind of thing.
// Authored as plain TypeScript typed-data in a JSON-serializable shape (no logic,
// no functions, no class instances) so a runtime JSON loader can replace the
// TS modules when the mod seam lands — see TDD §6. Instances (in state/) reference
// these by string ID and never embed their data.

/** A resource *kind* (the catalog entry), not a live balance. */
export interface ResourceDef {
  readonly id: string
  readonly name: string
  /** Storage cap for a fresh city. Overflow above the cap is wasted (GDD brake). */
  readonly baseCap: number
}

/**
 * Composition over inheritance (§1.3): a building is a bag of components, not a
 * subclass. For M1 the only component is Producer. New behaviours (Consumer,
 * Housing, Workforce…) arrive as new component types + systems, never by editing
 * this one.
 */
export interface ProducerComponent {
  readonly kind: 'producer'
  /** What this building emits each second at full effectiveness, before modifiers. */
  readonly outputs: ReadonlyArray<{ readonly resourceId: string; readonly ratePerSec: number }>
}

export type BuildingComponent = ProducerComponent

/** A building *kind*. Its recipe/behaviour lives entirely in data (D6). */
export interface BuildingDef {
  readonly id: string
  readonly name: string
  /** Purchase cost, keyed by resource ID. Debited on buy (economy). */
  readonly cost: Readonly<Record<string, number>>
  readonly components: ReadonlyArray<BuildingComponent>
}

/** The immutable content catalog, assembled from `content/` and validated at load. */
export interface ContentCatalog {
  readonly resources: ReadonlyArray<ResourceDef>
  readonly buildings: ReadonlyArray<BuildingDef>
}
