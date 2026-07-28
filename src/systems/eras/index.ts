// The era system's public surface (M10). Everything outside `systems/eras/` imports from here,
// so the internals (the transaction, the statistics adapters, the view builder) stay free to
// move without rippling.

export {
  advanceEra,
  currentEra,
  eraAvailability,
  hydrateEra,
  isEraAtLeast,
  nextEra,
  startingEra,
  type AdvanceEraResult,
  type EraAvailability,
} from './eras'
export {
  describeEraCondition,
  eraConditionProgress,
  meetsEraCondition,
  metConditionCount,
  type EraConditionProgress,
} from './conditions'
export { eraOrder, eraProgressView, type EraProgressView } from './queries'
