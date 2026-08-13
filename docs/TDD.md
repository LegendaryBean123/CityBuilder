# Technical Design Document — *Cozy Optimization City-Builder*

> The architectural blueprint for the game described in [GDD.md](GDD.md). This document specifies **how the software is organized and why**, so that implementation — including AI-assisted coding — can proceed in independent milestones without architectural redesign.
>
> **This is a high-level TDD, not an implementation guide.** It contains no code and no finalized interfaces. It defines layers, systems, boundaries, ownership, and the reasoning behind each decision.

**Document status:** Living document — first architecture pass.
**Companion document:** [GDD.md](GDD.md) (game design). Where the GDD already commits to architecture (Part 10, §79–§88), this TDD **adopts and extends** those commitments onto the concrete stack rather than re-deciding them.
**Last updated:** 2026-07-10

**Technology stack (fixed):** React · TypeScript · Vite · Tailwind CSS · Zustand · Motion · Tauri · Git · Vitest. Single-player, no backend, local data only.

---

## How this TDD relates to the GDD

The GDD's Part 10 ("Extensibility Architecture") already names seven load-bearing principles: **data-driven content, composition over inheritance, a deterministic headless simulation core, an event bus, a modifier stack, layered versioned state, and first-class clock + spatial services.** Those are not re-litigated here — they are *constitutional*. This TDD's contribution is to:

1. Map each principle onto the actual stack (what is a Zustand store vs. a plain TypeScript module vs. a React component).
2. Draw the **hard boundary between the simulation and React** — the single most important technical decision in the project.
3. Specify folder structure, state strategy, data models, the game loop, persistence, and UI architecture concretely enough to slice into milestones.

When this document and the GDD disagree on a *technical* matter, this document wins. When they disagree on a *design* matter, the GDD wins.

---

## Resolved technical decisions (review pass 1)

These decisions close ambiguities surfaced in architectural review. They are binding; the sections below reflect them. (D1–D7 came from review pass 1; **D8–D9 were resolved during M1 implementation**, **D10–D11 during M2**, **D12–D13 during M3**, **D14–D17 during M4**, and **D18–D29 across M5–M11** — as each milestone's code first exercised the seams.)

| # | Decision | Resolution | Where it lands |
|---|---|---|---|
| D1 | **Tick rate & offline catch-up** | **1 tick/sec, fixed-`dt`.** Offline replays the *same* fixed-step sim up to a cap (no coarse-`dt` approximation, ever). An 8h cap ≈ 29k ticks — replays in well under a second. | §7.1, §7.4, §12.2 |
| D2 | **Where the sim runs** | **Main thread**, with state updated **immutably via structural sharing** so unchanged branches keep identity and granular selectors don't re-render. (Worker deferred; not needed at 1/sec.) | §2, §5, §7.2 |
| D3 | **Stats backbone** | **Aggregates + bounded ring buffer.** Persist rolled-up aggregates; keep a fixed-size in-memory ring buffer of recent samples for live graphs. No unbounded log. | §3.16, §6.8 |
| D4 | **Modifier composition** | **Additive within a type, then multiply across types.** Same-type bonuses sum into one factor per type; types multiply together. Legible, stack-resistant. | §3.13, §12.6 |
| D5 | **Undo/redo scope** | **Spatial actions only** (place/move/remove revert the entity). The economy keeps ticking; no full state-snapshot time-travel. | §5.6, §9.3 |
| D6 | **Content format** | **TypeScript typed-data modules** for MVP (compile-time validation + AI ergonomics), authored in a JSON-serializable shape so a runtime JSON loader can replace it when the mod seam lands. | §4, §6 |
| D7 | **Event-bus semantics** | **Synchronous, within-tick, read-only.** Subscribers may not emit further events or mutate state — enforced structurally by the subscriber API (a handler receives only the event value and returns nothing, so it is handed no state reference; `simulate()` never depends on the bus). A dedicated lint rule that also bans a subscriber re-emitting is deferred to M8, when the subscriber layer (stats) lands. So there are no in-tick cascades and determinism holds. | §3.12 |
| D8 | **Sim orchestration placement** | **`simulate()` is a *generic* pipeline runner in `engine/`** (it runs an ordered list of steps and collects events — no game rules); the game-specific tick steps (apply-intents, resolve-production) live in `systems/` and are passed in. This keeps the dependency arrow downward-only — `systems → engine`, never `engine → systems` — so `engine/simulate.ts` stays the pure step while the *tick order* (a game rule) lives with the systems. Resolves the apparent tension between "engine owns `simulate()`" and "no game rules in engine." | §2, §4, §7.1 |
| D9 | **Intent-application timing** | **Player intents apply immediately as a zero-`dt` tick; wall-clock time advances the sim separately at fixed `dt = 1`** (production only). Taps/purchases feel instant; the sim clock (`tick`) increments only on time ticks. Determinism is unaffected — it is a property of the ordered `(state, intents, dt)` stream, which tests and offline replay drive explicitly, not of live wall-clock timing. The live loop and offline replay therefore share the one `simulate()` step. | §5.6, §7.1, §7.2 |
| D10 | **Spatial-query caching / invalidation** | **Cache the spatial index by *identity*, not by manual invalidation.** The `SpatialService` memoises a queryable `SpatialIndex` (occupancy + neighbour/radius/region + terrain) on the identity of the `(map, entities)` pair. Because state updates immutably with structural sharing (D2), those references change *only* on a place/move/remove — an ordinary production tick leaves them untouched, so the next query is a cache hit. Placement is thus the sole invalidator, for free, with **no hidden mutable state** (a rebuild is byte-identical to the cached index, so determinism is untouched). This is the concrete answer to the §3.5 warning "do NOT recompute spatial queries every tick." | §3.5, §12.1 |
| D11 | **Terrain adjacency as the first modifier source** | **Adjacency is data + a modifier source, never bespoke math.** A building's adjacency rules live on its def (`adjacencyBonuses: [{terrain, percentPerTile}]`, D6); a generic source counts orthogonal matching-terrain neighbours and emits one `type:'adjacency'` percent modifier per rule, which flows through `applyModifiers` (D4) — the *same* computation drives the effective rate and the legibility breakdown. No `if (id === …)` / `if (terrain === …)` anywhere. This is the M2 proof that "new things that change a number" arrive as modifier sources, not formula edits. | §3.4, §3.13, §12.6 |
| D12 | **Population floor / anti-death-spiral** | **Decline can never wipe out the workforce.** Population is an integer pool plus a bounded growth accumulator; it grows toward housing capacity on a food surplus and declines under famine/overcrowding, but **never below a housing-derived floor** `max(1, ⌊housing/2⌋)`. Because the floor is ≥ 1 and the manual tap-gather is always available, a starved city can always: keep ≥ 1 citizen → tap Wood → buy/staff a Farm → regrow. So there is **no unrecoverable death spiral** (a milestone exit criterion), while housing still meaningfully raises how much of a large city survives a famine. The accumulator is clamped to `[−DECLINE_SECONDS, GROWTH_SECONDS]` so a long famine/surplus can't bank arbitrary pressure and recovery stays responsive. Floor/growth/decline seconds and per-citizen food drain are tagged `[tuning]`. | §3.7 |
| D13 | **Staffing as a modifier source (linear to cap, P1)** | **Labour reaches production the same way adjacency does (D11) — a modifier source, not a formula branch.** A building's workforce capacity lives on its def (`{kind:'workforce', capacity}`, D6); a generic source emits one `type:'staffing'` percent modifier of value `workers/capacity − 1`, so `applyModifiers` (D4) yields `base × (workers/capacity)` and it *composes across types* with adjacency: `base × (1 + adjacency%) × (workers/capacity)`. Linear to the cap (P1): 0 workers → ×0, full → rated output. A producer with no workforce component runs at base (always on). No `if (id === …)` anywhere. **Note (P1 discrepancy):** the M3 task text illustrated staffing as "1 worker = 100%, 2 = 200%" (per-worker, uncapped); this implementation honours the *recorded* MVP parameter **P1** ("linear to a cap … 2/2 = 100%") per CLAUDE.md's "honor recorded decisions." | §3.4, §3.13 |
| D14 | **Market = a radius aura, the *second* adjacency system** | **The Market is a `ServiceAura` component (`{kind:'service_aura', radius, percent}`, D6), and its effect is a modifier source (`type:'market'`), exactly like terrain adjacency (D11) — never bespoke math.** For each producer, a generic source asks the shared `SpatialService` which auras cover its tile (reusing the existing `tilesInRadius` query — *no new spatial logic*) and emits one `type:'market'` percent per covering aura. Because it carries a distinct `type`, it *composes multiplicatively* with terrain adjacency and staffing through the D4 stack: `base × (1+Σadjacency%) × (1+Σmarket%) × (workers/cap)`. So **two adjacency systems coexist through one modifier stack**, and the same data drives the effective rate and the legibility breakdown. The Market is unstaffed/always-on: its cost is a board tile + the placement puzzle of centring it over producers (the "Rearrange" pull); an aura×staffing coupling was rejected as needless complexity. No `if (id === 'market')` anywhere. | §3.4, §3.5, §3.13 |
| D15 | **Land expansion = origin-preserving board growth, a purchase not an undo op** | **Expansion grows the board a fixed step (`EXPANSION_STEP` = 1 tile per dimension, 8×8 → 9×9 → …, capped at `MAX_BOARD_SIZE` = 16 — one frontier ring per purchase) while preserving every existing tile at its (x,y) and every entity's coordinates.** New frontier terrain is *not* re-rolled independently — it is **sampled from the same coordinate-based terrain field `terrainAt(seed, x, y)` (D22) that generated the initial map**, so the L-shaped frontier just reveals more of one continuous world and forests/rivers flow across the seam instead of stopping at the old boundary. (An earlier design grew the frontier from an independent seeded-RNG random walk, which made terrain visibly break at the seam; the coordinate-field approach fixes that structurally and keeps it deterministic and replay-safe — sampling consumes no RNG draws, so the threaded RngState is returned unchanged.) Three integrations still fall out of existing seams with *no new code*: (a) **persistence** — the board is just `{width,height,tiles}`, and tolerant loading (§8.3) already validates arbitrary consistent dims, so a grown board round-trips with no migration (`CURRENT_SAVE_VERSION` unchanged); (b) **spatial caching** — the service memoises on `(map, entities)` identity (D10), and expansion returns a *new map object under the same entities array*, which is precisely the "map changed under stable entities" cache-miss the service was built for; (c) **placement & undo** — growth is origin-preserving, so nothing already placed moves and no pending spatial-undo entry (D5) is invalidated. Expansion *debits resources*, so — like `buyBuilding` — it is deliberately **not** on the spatial-undo stack (undo stays economy-free, D5). Expansion count/cost are **derived from board size** (no new state field). Growth is still origin-preserving (down-and-right), *not* symmetric in all directions — symmetric growth would force remapping every entity coordinate + the undo stack and is deliberately declined here. | §3.5, §5.6, §8.3, §12.1 |
| D16 | **Data-driven unlocks via a generic `Requirement` prerequisite (R5)** | **A building's unlock gate is a data list `requires: Requirement[]` on its def, evaluated by one generic predicate — no per-content branching.** The `Requirement` union (`buildingCount` / `population` / `resourceAmount`, extensible) is the *reusable primitive R5 calls for*: M9's tech tree gives nodes the same `Requirement[]` and adds a `techUnlocked` kind to the evaluator, so the tech tree **extends** this system rather than replacing it. Evaluation is **purely derived** (§5.4) — no stored unlocked-set, no save field, no migration — so a gate is a data edit. The cost is non-stickiness: dropping below `population 8` re-locks the Market's *buy* option (a placed Market stays; you own it). This is legible and recoverable, and the right default until M9 introduces genuinely permanent (stored) tech unlocks. | §3.9, §3.10, §5.4 |
| D17 | **"What should I do next?" advisor = a pure derived bottleneck selector** | **The HUD's contextual hint is a read-only pure function `nextHint(city) → {kind, text}` over the same derived figures the sim already exposes (production rates, idle citizens, housing, unlocks, board occupancy).** It owns no state, mutates nothing, and returns a *stable string* keyed on thresholds (not raw per-tick values), so the HUD re-renders only when the *advice* changes. The ordered checks encode the retention loop (staff what you have → feed/house them → buy the newly unlocked → place → expand → optimise), so following the hint walks Buy More → Expand → Rearrange → Unlock. Being a pure selector, it is unit-tested as `state → hint` (R4). | §5.4, §9.1 |
| D18 | **Offline replay is committed on load (idempotent catch-up)** | **After the offline span is replayed, the caught-up state is immediately re-saved stamped at the load instant (`now`), consuming the elapsed time exactly once.** Offline catch-up = "replay N ticks" (D1); the only new rule M5 adds is that the *stale* `savedAt` must be overwritten at load, or a close-and-reopen would recompute the same span and grant its gains again (a duplicate-replay / offline-farming exploit). The commit lives in `persistence/session.loadAndReplay`, which takes `now` as a parameter (never reads a clock), so the whole flow — load → cap → replay → commit — is deterministic and testable end-to-end. The 4h cap (P4) bounds the replay; the commit bounds the *count* of replays to one. | §7.4, §8.6 |
| D19 | **Persistence resilience: one rolling backup, validate-before-rotate, corruption gate** | **A single backup slot plus two guards that keep "backup always holds a recoverable save" true.** (a) *Corruption gate:* `deserialize` rejects a slot that parses to a non-object (`null`/number/string/array) as corrupt rather than tolerantly hydrating it into a fresh city — so a garbage main falls back to the backup instead of silently discarding recoverable progress. (b) *Validate-before-rotate:* `saveGame` rotates the previous main into the backup only if it is itself a structurally-valid save, so recovering from backup and re-saving can never clobber the good backup with the corrupt main it just skipped. Load tries main then backup; the first that deserializes wins. Deeper rolling backups and the migration-chain fixtures are deferred to M18 — this is the M5 floor: never lose a recoverable city to a single bad write. | §8.2, §8.5, §8.6 |
| D20 | **Autosave spans the browser lifecycle, de-duplicated by state identity** | **Persist on `visibilitychange`→hidden + `pagehide` + `beforeunload` (none reliable alone: beforeunload is desktop-only in practice, pagehide covers bfcache/mobile nav, visibilitychange→hidden is the one signal a backgrounded mobile tab reliably fires before discard), plus a periodic timer and a debounced meaningful-change subscriber (D7).** All paths funnel through one `save()` that skips when the current `GameState` reference equals the last saved one — sound because state updates immutably with structural sharing (D2), so reference-equality *is* value-equality. This collapses the burst of unload events a single tab-close fires into one write instead of thrashing storage. | §8.2 |
| D21 | **M6 polish is additive-by-construction: derive/reuse, never duplicate or store** | **Every MVP-polish feature rides an existing seam rather than adding logic.** (a) *Legibility* is a pure read of the modifier stack: the resource and building breakdowns are computed from the *same* `entityProduction` + `foodConsumptionRate` that drive production and the HUD rate, so the "why" can never diverge from the "what" (no second formula — the §12.4 anti-duplication rule made concrete). (b) *Onboarding* is a **stateless derivation** `onboardingStep(city) → step | null` — no saved tutorial cursor, no migration, self-healing on undo, gone once the first producer is placed & staffed; the current step is a pure function of what the player has done. (c) *Motion* chases sim truth (§7.3): displayed numbers ease toward state and always land exactly on target (offline-catchup snap), honoring `prefers-reduced-motion`; animation owns no truth. (d) *Playtest metrics* are a read-only event-bus subscriber (D7) into an ephemeral, never-saved store, displayed only behind a `?playtest` flag. Net: the whole milestone touched **no sim code** — the additivity audit (three tests, TDD §79) passes by construction. | §7.3, §9.1, §12.4 |
| D23 | **Production chains = recipe data on the Producer component, resolved by the generic production step (no chain-specific code)** | **A producer is a *recipe*: the existing `ProducerComponent` gains an optional `inputs: ResourceFlow[]` beside its `outputs` (D6 data), and the production system reads both generically — no `if (id === 'sawmill')`, no new component, no engine tick edit.** Each tick, a producer's inputs and outputs are scaled by the *same* modifier set (adjacency/market/staffing), so the recipe ratio is invariant under modifiers (a +40% Sawmill draws +40% Wood and makes +40% Planks). A producer with no `inputs` is a *raw extractor* (Lumber Camp/Farm/Quarry) exactly as before — the field is additive, so every pre-M7 def and save is untouched. Two views stay deliberately separate: **capacity** (`entityProduction`/`entityConsumption`/`productionRates`/`inputRates` — what a producer *would* make/draw at full throughput; pure over `(map,entities)`, so the D10 identity memo holds and the HUD rate-arrows never drift) vs **actual** (`resolveProduction` throttles capacity by a `throughputFraction` measured against the *live* ledger — starvation). Starvation is *partial and ratio-preserving*: a recipe short on an input runs at the bottleneck fraction `min(have/need)` (0 when an input is empty → idle; every input and output scaled by that one fraction), and a fully-starved multi-input factory consumes *nothing* (no partial waste). Inputs are drawn from the *running* ledger in entity order, so a Lumber Camp can feed a Sawmill the same tick — deterministic, and identical live vs. offline (offline is still "run N ticks"). `consumptionRates` folds recipe draws in beside the citizen food drain, so every net-rate reader (HUD, breakdown, advisor) reflects consumption for free; the "why this number" panels gain a *Consumes* section and a producing/starved/unstaffed status, derived from the same recipe the sim runs. The Sawmill/Workshop want the timber/rock regions by *reusing* terrain adjacency (D11) — the "sawmill beside its extractor" pull is an emergent consequence of shared terrain appetite, not a bespoke proximity rule. **The one engine touch** is symmetric completion of the registry's generic "all resource references resolve" validation (§12.7) to cover recipe *inputs* alongside the outputs/costs/adjacency/requirements it already checks — not a game rule, no content branch, closing a latent trap for future content rather than enabling the milestone. | §3.4, §3.13, §6.2, §12.7 |
| D22 | **Terrain is a pure function of world coordinates, sampled from a noise field** | **`terrainAt(seed, x, y) → terrainId` is the single source of truth for the board, used by *both* initial generation and land-expansion frontiers (D15).** It reads a deterministic value-noise / fBm field from a new generic substrate `engine/noise` (a peer of the seeded RNG and grid math, built on the *same* `mix32` finalizer the RNG uses — no second hash), so terrain is a pure function of the **stable, saved** `rng.seed` and the absolute coordinate. It **consumes no RNG draws** (the cursor is untouched, and `generateMap`/`growMap` return their RngState unchanged) — which is exactly what lets generation and expansion agree on shared coordinates and makes terrain *continuous across the expansion seam* (D15). Per-tile precedence is **WATER → FOREST → ROCK → GRASS**: forest and rock are thresholded fBm clumps on independent per-feature seed offsets (organic, contiguous — not the single-tile speckle of the prior random-walk generator), and water is a **meandering river** whose centerline is a low-frequency 1-D noise curve anchored to the board's origin region (so it lands on a fresh 8×8 and stays seam-stable as the board grows), filled *between adjacent centerline samples* so the river is always orthogonally connected (it never breaks into diagonal dots). A pure, non-looping **playability net** converts the single highest-forest-field tile to forest if a seed would otherwise yield none, guaranteeing the Lumber Camp payoff without a retry loop; grass stays the clear majority by tuning. This replaces the M2 random-walk generator (forest clusters + edge-strip "water") — the fix for the "forests/rivers stop abruptly" report — as an **additive** change: the `{map, rng}` contract and all three callers (create-initial, expansion, save-regeneration) are unchanged. Field shape (frequencies, thresholds, river amplitude/probability) is tagged `[tuning]`. | §3.5, §12.1 |
| D24 | **Stats aggregates accrue *inside the deterministic tick*; the ring buffer is the bus subscriber** | **The persisted stats aggregates (D3) are folded by a read-only stats *tick step* that observes the tick's events (`ctx.events`) and writes only the `CityState.stats`/`MetaState.stats` slices — not by a bus subscriber.** This resolves a real tension: §3.16 frames stats as "a pure read-only subscriber over the event bus," but D3/§6.8 persist the aggregates *in state* and offline replay (D1/D18) threads real ticks *without publishing to the bus* — so a bus-only subscriber would silently miss all offline progress and could not keep a saved aggregate in step. Folding inside the tick makes live play, offline replay, and the determinism test (R7) accrue **identically** (same events ⇒ same aggregate). It stays **read-only over the sim (D7)** in the sense that matters — the aggregate is *write-only* w.r.t. every other system: no sim step reads `stats`, so statistics can never influence production, population, RNG, or the clock (a regression test injects a garbage aggregate mid-run and asserts the sim result is byte-identical). The **transient ring buffer** *is* the literal D7 bus subscriber — `state/statistics.ts` samples one snapshot per `tick` heartbeat into an ephemeral, never-saved store (out of `GameState`, so the determinism hash is untouched). The **query layer** (`systems/stats/queries`) is the only sanctioned reader of the aggregate shape, so downstream consumers (era gate M10, achievements/rating/challenges M16, prestige) are pure queries. **The one engine touch** is additive and generic: `TickContext` gained a read-only `events` view (the dual of `emit`), the minimal seam an end-of-tick observer step needs — exactly the tick order TDD §7.1 already specifies ("final step: emit events for the stats backbone"). Two additive domain events (`resourceConsumed`, a `tick` heartbeat) round out the vocabulary. No migration: aggregates ride the tolerant loader (pre-M8 saves default to zeroed stats). | §3.16, §6.8, §7.1 |
| D25 | **Technology tree = a data-driven DAG whose effects are modifier sources + unlock gates; RP is a resource; tech state lives in CityState** | **A tech node is a data row (`content/tech`): its prerequisites are a `Requirement[]` (the DAG edges are `techUnlocked` requirements — D16's promised extension), its cost is RP, and its effect is either a `type:'tech'` *modifier source* (`systems/tech/techModifiers`, spread into `producerModifiers`) or the inverse of a building's `techUnlocked` gate (an *unlock node*).** So the tech tree reshapes the economy through the *existing* modifier stack (D4) and unlock evaluator (D16) — "the engine asks *what modifiers exist*, not *which tech is unlocked*" — with no per-tech branching and no engine game-logic. **RP is a normal resource** (`content/resources`) produced by a Research Lab (a recipe consuming Tools + labour, reusing M7 production) and spent through the economy (`canAfford`/`spend`), so research needs no bespoke currency; the GDD's "flow, don't hoard" is approximated by a cap (the auto-spend queue is deferred). **The stored unlocked-node set lives in `CityState.research`** (per-run, prestige-resettable per §3.9/§6.8) — which keeps the `meetsRequirement(req, city)` signature unchanged (it reads `city.research`), so adding `techUnlocked` ripples nowhere. **Mutually-exclusive keystone forks** are an `exclusiveGroup` tag: researching one node locks its siblings this run (GDD §65 — balanced sidegrades, never traps), enforced in the one `researchTech` transaction. **Determinism holds** because research is an ordinary intent applied inside the tick — live play, offline replay, and the R7 test drive the same step; tech modifiers read the persisted `research`, so offline production reflects unlocked nodes identically. **The one generic infrastructure edit** is teaching the content registry a `technologies` kind (validated like every other content kind, plus a prerequisite-DAG cycle check) — after which a new technology is a pure data edit, no engine change (the M9 exit criterion). No migration: `research` rides the tolerant loader (pre-M9 saves → nothing unlocked). A queryable tech-depth API (`systems/tech/queries`) is the seam M10's advancement gate and M16's achievements read. | §3.9, §6.6, §3.13, §5.4 |
| D26 | **Eras = a data-only ladder whose gate is a query over the M8 statistics; advancing is a player intent** | **An era is a content row (`content/eras`) carrying a name, an `order`, and an `advancement` gate; the run stores only `CityState.era.currentId`.** The era system owns *no* era-specific behaviour: what an era *does* is entirely a consequence of other content pointing back at it through a new `{kind:'eraAtLeast'}` **Requirement** (D16's vocabulary, reused a third time after M9's `techUnlocked`) — buildings that reveal, technologies that open, zoning rules that switch on. So a fourth era is a data row plus gates on the content it should open: no branch anywhere names an era, and no system asks *which era is it* in order to decide how to behave — they ask *are my requirements met*, exactly as they already did. **The advancement gate is GDD §55's "small required core + any N of M"**: a one-time resource basket (+ optional hard `requires`) plus a choose-from menu of `EraCondition`s, each of which is a **query over the per-run `StatAggregates`** via `systems/stats/queries` — never an inspection of live simulation state. Core-plus-any-N is what keeps specialisation viable (review finding F4): everyone does the basics, but an industrialist advances on output while a spatial optimiser advances on placements and rearrangements. Two properties fall out of sourcing the gate from statistics: it is **monotonic** (totals and peaks only rise, so a satisfied condition can never un-satisfy itself — a famine can re-lock a *building*, never take back an era), and it is **deterministic** (the aggregate is a pure fold of the event stream, so same seed + intents ⇒ same stats ⇒ same era, live or replayed). **This deliberately narrows D24.** M8 asserted that *nothing* in the sim reads the stats slices, with a regression test to match; the era gate is now the single sanctioned reader, and the test was narrowed to the guarantee that still matters — statistics cannot steer production, population, RNG, or the clock. It reads the **per-run** copy (`CityState.stats`), never the lifetime one, so progression resets with the city on prestige. **Advancing is an intent** (`advanceEra`), applied inside the tick like `researchTech`: it keeps the milestone a deliberate, celebrated build (GDD §55) rather than a threshold that trips silently, it stays in the replayed intent log, and it means a 4-hour absence never re-writes the ruleset under a returning player (asserted: offline replay never advances an era). It emits **`EraAdvanced`**, which is a *notification*, not a mechanism — the transition is complete when the state changes, and every functional reveal is a derived `eraAtLeast` read, so a missing subscriber breaks nothing (the UI banner is one such subscriber, in `state/`). M8's reserved `eraTicks` seam is now filled by the stats step, attributing each tick to the era in force. No migration: `era` rides the tolerant loader (pre-M10 saves → the first rung; an unresolvable id falls back *down* the ladder, never up). | §3.10, §6.8, §5.4 |
| D27 | **Zoning = building-to-building adjacency as a modifier source, with per-rule Requirement gates** | **A building's `neighborBonuses` are signed rules keyed on a *neighbouring building's* def id (`{defId, percentPerNeighbor, requires?}`), read by a generic `type:'zoning'` modifier source — the third source of the same shape after terrain adjacency (D11) and the Market aura (D14), and the second half of the GDD's two-sided adjacency (§36: a building has likes *and* dislikes).** Signed, two-sided rules are what stop a spatial game degenerating into one optimal blob: industry wants its supplier close and its neighbours' housing far, so the optimal city grows *structure* — a working quarter set apart from a residential one — instead of an undifferentiated mass. **Each rule carries its own `Requirement[]` gate**, which is the mechanism behind M10's headline beat: the Town-era rules contribute exactly nothing for two eras and then, on one advance, re-score every industrial tile at once — without moving, removing, or taking away anything the player owns (GDD §55). The board simply *means* something new, and the city built under the old rules is worth re-solving. Because the gate is the ordinary Requirement vocabulary, a rule can equally key on a technology or a population with no new plumbing. Consequences that fall out of existing seams: the modifiers compose through the D4 stack (summing within `zoning`, multiplying across types), they scale the *whole recipe* so the M7 input:output ratio is invariant (D23), the legibility breakdown names the cause ("beside House −30%") from the same data the sim scored, and the placement preview folds them in so a hover never lies about a tile. **Two supporting edits, both generic:** the read-side rates memo gained `era` in its key (a stale hit would otherwise let a just-advanced era's rules silently do nothing), and the engine's `SpatialIndex` occupancy map now stores the *entity* rather than its id (`entityAt`), so a neighbour's def is an O(1) lookup instead of an O(N) scan per neighbour — substrate generalisation, no game rule. | §3.4, §3.5, §3.13 |
| D28 | **Unlock requirements are enforced in the transaction, not only in the UI** | **`buyBuilding` now checks `meetsAll(def.requires, city, registry)` before debiting.** From M4 to M9 the gate lived only in the catalog view (the UI hid a locked row), which was harmless while every gate was a soft milestone cadence — but an era gate is a progression contract, and content revealed by reaching an era must be genuinely unreachable before it, or the gate is decoration. Validating in the transaction also makes the intent API honest: a dispatched intent, a replayed log, and a UI click now obey identical rules, which is what §5.6 means by "intents are validated and applied by systems". Related: `meetsRequirement` gained a `registry` parameter, because `eraAtLeast` compares era *order*, which is content and must never be denormalised into saved state. | §3.8, §5.6 |
| D29 | **The dashboard is a derived read layer over existing seams; the three windows are view state** | **M11 added no game state, no engine edit, no intent, and no second economy.** The frame is `uiStore.activeWindow` — navigation as swappable canvases behind one persistent HUD (§9.2), never routing — and every Manage figure is a *derivation* of reads that already existed: net rates from `netProductionRates`, per-building output and efficiency from `entityProduction`, running/starved/unstaffed from `productionStatus`, allocation from the citizens system. Two new pure modules hold what genuinely didn't exist: `systems/economy/storage` (time-to-full/empty is a function of `(amount, cap, netRate)` — nothing more, so a forecast can never disagree with the rate it forecasts) and `systems/advisor/bottleneck` (issue classification + ranking, placed beside `nextHint` because naming the binding constraint at *list* granularity is the same job as D17's at *city* granularity). Three consequences are load-bearing. (a) **Traceability is structural, not a feature**: the Manage ledger, the HUD chip, the resource breakdown, and the sim all read one number, so "why is this rate what it is" has one answer everywhere it is asked — the §12.4 anti-duplication rule again, now at dashboard scale. Efficiency and "throughput lost" are computed by running the *same* `entityProduction` over a hypothetical fully-staffed copy (the technique the placement preview already uses), never by a bespoke `×workers/cap`. (b) **Attention badges count the same arrays their window renders** (`countIssues` takes the derived rows, not a city), so a badge can never advertise a problem the window won't show, and the always-mounted switcher costs no extra modifier work. (c) **Graphs consume M8's ring buffer and nothing else** — `StatSample` was deliberately *not* widened to per-resource series, because that is a change to the statistics backbone (D3) rather than a dashboard feature; the graph window simply *is* the ring's bound. Unlike the HUD's rate arrows these reads are intentionally un-memoised on `(map, entities)` — starvation and staffing status read the live ledger, which changes every tick — so they were measured instead: 1.8 ms for the whole dashboard on a maxed 16×16 board against a 1000 ms tick budget. Cross-window jumps reuse entity identity and the existing selection rather than duplicating location state. | §9.1, §9.2, §9.6, §5.4, §12.4 |
---

# 1. Technical Goals

The engineering philosophy exists to serve one structural fact about this game: **it is two deep systems (an idle economy and a spatial board) that must feel like one, and it must keep accreting "things that change the numbers" for years without rewrites.** Every goal below is chosen because it protects that future.

### 1.1 A headless, deterministic simulation core, fully decoupled from React
The simulation — production, population, placement effects, threats — is plain TypeScript that knows nothing about React, the DOM, or wall-clock time. React is a *view* that renders simulation state and dispatches *intents* back into it.

**Why it supports long-term development:** This is the highest-leverage decision in the project. It makes the same code path serve live play **and** offline catch-up (just run more ticks), makes the entire economy unit-testable without rendering, makes prestige and multiple-cities possible (the sim is an instantiable thing, not a global singleton tangled in components), and prevents the classic idle-game disaster of "the offline math drifted out of sync with the online math." It also means a React rewrite or a Tauri-vs-web decision never touches game logic.

### 1.2 Data-driven content, referenced by string ID
Buildings, resources, recipes, tech nodes, terrain types, events, and achievements are **data definitions**, not code. Logic asks "what does this definition say," never "if building === Sawmill."

**Why:** The number-one cause of "we need a major refactor" in content-heavy games is content baked into branches. Data-driven content means roughly half the future-feature list (decorations, biomes, trade goods, the foundation of mods) ships as data files with zero engine changes, and content can be balanced by editing data, not recompiling logic.

### 1.3 Composition over inheritance for entities
A building is a bag of components (Producer, Consumer, Storage, Housing, ServiceAura, Workforce, Damageable…), not a node in a class tree.

**Why:** Future features cross-cut the hierarchy — disasters affect *all* entity types, trade affects *some*, power affects a new subset. An inheritance tree calcifies and forces rewrites whenever a feature doesn't respect its shape. Components make every future behavior opt-in *per entity, via data*.

### 1.4 Loose coupling through an event bus and a modifier stack
Systems do not call each other directly. They emit/subscribe to events, and every computed number is the result of an ordered stack of modifiers contributed by many independent sources.

**Why:** These two mechanisms are what make the GDD's promise — "new features are added at the edges, never by editing existing systems" — literally true. A new feature (weather, a quest tracker, prestige bonuses) subscribes to events and pushes modifiers; no existing system's code changes. The modifier stack additionally *is* the legibility feature (the "why is this number what it is" breakdown), so it serves Pillar 5 for free.

### 1.5 Feature-first, modular organization with explicit boundaries
Code is grouped by *system/feature* (economy, citizens, placement, tech…) behind narrow public surfaces, not scattered by file type.

**Why:** A developer or AI agent working on "the citizen system" should find everything in one place and be able to change it without reading the whole codebase. Narrow boundaries mean changes stay local, which is what makes milestone-by-milestone development possible without merge chaos or hidden breakage.

### 1.6 Predictable, single-source-of-truth state management
There is exactly one authoritative copy of game state (the simulation's). Zustand stores expose it to React; React never owns game truth. State transitions happen only through defined intents/reducers, never ad-hoc mutation from components.

**Why:** Predictable state is testable state, savable state, and debuggable state. When any number can be changed from anywhere, save/load corrupts, undo becomes impossible, and bugs become unreproducible. One source of truth with disciplined transitions is what keeps a long-lived idle game stable.

### 1.7 Testability as a first-class constraint
Because the sim is headless and deterministic (seeded RNG, injected time), the entire economy can be tested as pure functions: given a state and inputs, assert the next state. UI tests cover rendering and intent dispatch separately.

**Why:** Balance and correctness in an idle game are economic claims ("a sawmill next to a forest yields +10%", "offline for 8h caps at the buffer"). Those claims must be *executable assertions*, or balancing silently rots. Determinism turns the entire design into something you can regression-test.

### 1.8 Simplicity / no speculative abstraction
We build the seven structural seams now (they are cheap early, ruinous to retrofit) and **defer the features**. We do not abstract beyond a named future need.

**Why:** Extensibility, not architecture astronautics. Every pattern here maps to a specific item on the GDD's future-feature list (§87). Indirection without a named consumer is just cost.

---

# 2. High-Level Architecture

The application is a stack of layers with a strict dependency rule: **dependencies point downward only.** The UI knows about the systems; the systems do not know about the UI. The simulation core depends on nothing above it.

```
┌─────────────────────────────────────────────────────────────┐
│  UI LAYER  (React + Tailwind + Motion)                       │
│  Build · Manage · City windows, HUD, shared components.       │
│  Renders state, dispatches intents. Owns NO game truth.       │
└───────────────▲───────────────────────────┬─────────────────┘
                │ selectors (read)           │ intents (write)
┌───────────────┴───────────────────────────▼─────────────────┐
│  STATE / BINDING LAYER  (Zustand)                            │
│  Stores that expose sim state to React + UI-only state.      │
│  Adapts the headless sim to the reactive view.               │
└───────────────▲───────────────────────────┬─────────────────┘
                │ reads state                │ applies intents
┌───────────────┴───────────────────────────▼─────────────────┐
│  GAME SYSTEMS LAYER  (plain TypeScript, headless)            │
│  Economy, Citizens, Placement, Production, Tech, Resilience…  │
│  Communicate via Event Bus; compute via Modifier Stack.      │
└───────────────▲───────────────────────────┬─────────────────┘
                │ reads/writes               │
┌───────────────┴───────────────────────────▼─────────────────┐
│  SIMULATION CORE  (the engine)                               │
│  Clock · Tick scheduler · Spatial Service · Event Bus ·      │
│  Modifier Stack · Content Registry · RNG. Pure & deterministic.│
└───────────────▲───────────────────────────┬─────────────────┘
                │                            │
┌───────────────┴───────────────────────────▼─────────────────┐
│  GAME STATE  (plain serializable data)                       │
│  MetaState ▸ WorldState ▸ CityState ▸ EntityState.           │
└───────────────▲───────────────────────────┬─────────────────┘
                │ serialize                  │ hydrate
┌───────────────┴───────────────────────────▼─────────────────┐
│  PERSISTENCE LAYER                                           │
│  Save/load, versioning, migrations, backups, autosave.       │
│  Storage adapter (Tauri FS ▸ falls back to web storage).     │
└─────────────────────────────────────────────────────────────┘

         UTILITIES (cross-cutting, depended on by all)
   math/rng · id · time formatting · geometry · guards · logging
```

### Layer responsibilities

- **UI Layer** — Everything the player sees and touches. Renders from selectors, dispatches intents, runs presentation animation (Motion). It is *replaceable*: nothing below it should ever need to know a button exists. Owns only ephemeral view state (which panel is open, hover, camera position).

- **State / Binding Layer (Zustand)** — The adapter between the headless sim and React's reactive model. Holds the canonical state object and exposes **selectors** (efficient reads) and **intent dispatchers** (writes). This is the *only* place the two worlds meet. Keeping it thin is what stops React-isms from leaking into the sim and sim details from leaking into components.

- **Game Systems Layer** — The actual game: how production resolves, how population grows, how placement creates bonuses, how threats escalate. Each system is a cohesive module with a narrow surface. Systems never import each other's internals; they coordinate through events and shared services.

- **Simulation Core (the engine)** — The substrate every system runs on: the clock and tick scheduler, the spatial/grid service, the event bus, the modifier stack, the content registry, and the seeded RNG. This is generic machinery with no game-specific rules — which is exactly why it's stable.

- **Game State** — Plain, serializable data partitioned by lifetime (Meta ▸ World ▸ City ▸ Entity). It is *just data* — no methods, no class instances with behavior — so it serializes cleanly and migrates predictably.

- **Persistence Layer** — Turns state into save files and back, with versioning, migration, backups, and autosave cadence. Behind a storage adapter so the same logic works in the Tauri desktop build (real filesystem) and a web build (IndexedDB/localStorage) without the game knowing the difference.

- **Utilities** — Pure, dependency-free helpers (geometry, formatting, seeded math, id generation, type guards). Depended upon by everyone, depending on no one.

**Why this shape:** The downward-only dependency rule is the whole point. It guarantees the simulation can be developed and tested with no UI, the UI can be redesigned with no risk to game logic, and persistence can change storage backends without touching either. Each layer can be milestoned independently because its contract with neighbors is explicit and narrow.

---

# 3. Core Game Systems

Systems are the Game Systems Layer. Each is a cohesive module owning a slice of behavior. Below, every system lists purpose, responsibilities, dependencies, the data it owns, and its interactions. Per the GDD, systems coordinate through the **event bus** and shared **clock/spatial/modifier** services — so "dependencies" means *runtime collaboration*, not direct imports of internals.

A guiding rule: **a system owns its data and the rules that change it; everyone else observes via events or reads via selectors.** This is what keeps the systems decoupled.

### 3.1 Content Registry (foundational, not a gameplay system)
- **Purpose:** Load and serve all content definitions (resources, buildings, recipes, tech nodes, terrain, events, achievements) at startup, keyed by string ID.
- **Responsibilities:** Validate definitions; resolve references; provide lookup by ID and by query (e.g. "all extractors"). Later: merge mod data folders.
- **Dependencies:** None (it is the bottom of the content world). Everything else depends on it.
- **Owns:** The immutable content catalog. (Not save state — content is shipped data, not player data.)
- **Interactions:** Every system reads definitions from it. The simulation interprets definitions; it never hardcodes content.

### 3.2 Simulation Core / Tick Engine
- **Purpose:** Advance the world by discrete ticks deterministically.
- **Responsibilities:** Own the clock; schedule and order each tick's system updates; run the same step for live play and offline fast-forward; host the seeded RNG.
- **Dependencies:** Clock service; all gameplay systems (it drives them in a defined order).
- **Owns:** The current authoritative state reference and the tick cadence. Time-of-record (the value passed into the sim), never `Date.now()` scattered around.
- **Interactions:** Calls each system's tick step; emits lifecycle events (TickStarted/TickCompleted). It is the heartbeat (see §7).

### 3.3 Resource / Economy System
- **Purpose:** Track every resource amount, rate, and storage cap; reconcile production against consumption and caps each tick.
- **Responsibilities:** Apply produced/consumed deltas; enforce storage caps (overflow is wasted, per the GDD brake); compute net rates and time-to-full/empty; maintain the contribution breakdown ("Wood +6/s = Sawmill ×2 + Forester − upkeep") that powers the Manage window's legibility feature.
- **Dependencies:** Production System (supplies deltas), Modifier Stack (rates are modified), Storage data.
- **Owns:** Resource balances, rates, and storage capacities (CityState).
- **Interactions:** Consumes Production outputs; feeds Population (food), Tech (RP), Resilience (reserves). Emits ResourceCapped / ResourceDepleted events that the UI and threat system react to.

### 3.4 Production System
- **Purpose:** Run each producing building: convert inputs to outputs at a rate shaped by staffing, adjacency, tech, happiness, and global modifiers.
- **Responsibilities:** For each Producer entity, gather its input availability, compute its effective rate through the modifier stack, and emit the resulting resource deltas. Respect production chains (refined goods need raw inputs present).
- **Dependencies:** Economy (input availability, output sink), Citizens (staffing curve), Placement/Spatial (adjacency & logistics), Modifier Stack, Content Registry (recipes).
- **Owns:** Per-building production state (current rate, efficiency %, running/idle/starved).
- **Interactions:** The hub of the economy loop. Reads from almost everything; writes resource deltas to Economy. Emits ResourceProduced for the stats backbone.

### 3.5 Placement / Spatial System
- **Purpose:** Manage the board — where entities sit on the lot grid, and compute spatial relationships (adjacency, districts, logistics connectivity, service radius, nuisance).
- **Responsibilities:** Validate placement (terrain rules, footprint fit, node slots); place/move/remove entities; compute adjacency profiles and district membership; expose the grid as a queryable Spatial Service (neighbors, radius, connectivity, region).
- **Dependencies:** Spatial Service (the grid primitive), Content Registry (placement rules, footprints, adjacency profiles), Terrain data.
- **Owns:** Lot grid occupancy, entity positions, terrain map, district definitions.
- **Interactions:** Feeds Production (adjacency/logistics modifiers), Citizens (housing/service coverage), Resilience (area effects, what's protected). The spatial source of truth for the whole game. Emits BuildingPlaced/Moved/Removed.

### 3.6 Inventory System
- **Purpose:** Hold buildings the player has *bought but not yet placed* — the GDD's deliberate "purchase ≠ placement" split.
- **Responsibilities:** Add bought items; remove on placement; return on removal; report counts for the City-tab "something to place" badge.
- **Dependencies:** Economy (purchase debits resources), Placement (placement consumes inventory).
- **Owns:** The unplaced-building inventory (CityState).
- **Interactions:** Build window writes to it on Buy; City window reads/consumes it on placement. Small but architecturally important — it's the seam that keeps the economic decision separate from the spatial one.

### 3.7 Citizen System
- **Purpose:** Manage the population pool, worker assignment, happiness, workforce skill, and (late game) automation.
- **Responsibilities:** Grow/shrink the population toward housing capacity based on food and happiness; assign/unassign workers to building slots; compute the staffing curve (required/optimal/max); track aggregate workforce skill (specialization + experience, attached to workers so relocation never loses skill); derive city-wide happiness.
- **Dependencies:** Economy (food), Placement (housing capacity, service coverage), Modifier Stack (happiness affects rates mildly + growth gate), Content Registry.
- **Owns:** Population pool, assignments, happiness, workforce-skill aggregates (CityState).
- **Interactions:** Supplies labor to Production; consumes food from Economy; gates growth on Placement's housing. Emits CitizenAssigned, HappinessChanged, PopulationGrew.

### 3.8 Economy/Purchasing flows
*(Not a separate runtime system but a coordinated flow across Economy + Inventory + Tech.)* Buying a building debits resources (Economy), credits Inventory; researching debits RP (Economy), unlocks content (Tech). Kept as a flow, not a god-system, to avoid hidden coupling.

### 3.9 Technology System
- **Purpose:** The research tree — spend Research Points to unlock new content, verbs, and modifiers.
- **Responsibilities:** Track unlocked nodes; validate prerequisites (the DAG); apply a node's effects (unlock content in the registry's "available" set, or push permanent modifiers); manage keystone forks (mutually exclusive choices).
- **Dependencies:** Economy (RP), Content Registry (node definitions and what they unlock), Modifier Stack (tech bonuses).
- **Owns:** Unlocked-node set and fork choices (CityState; some unlocks may be Meta later for prestige).
- **Interactions:** Reshapes the other loops by unlocking buildings/recipes and pushing modifiers. Emits TechUnlocked. Pure additive: a new tech is a data row plus, at most, a new modifier source.
- **Built (M9) — implementation note (D25):** shipped in `content/tech/` (the node data), `systems/tech/` (the `researchTech` transaction, the `techModifiers` source, the query API), and a minimal tree UI. Prerequisites are the D16 `Requirement[]` with a new `techUnlocked` kind (the DAG edges); effects are a `type:'tech'` modifier source + `techUnlocked`-gated buildings; RP is a resource produced by a Research Lab and spent through the economy; the unlocked-node set lives in `CityState.research`; keystone forks are an `exclusiveGroup` tag enforced in the transaction. Research is an ordinary intent, so it is deterministic and offline-safe; the registry gained a validated `technologies` content kind with a prereq-DAG cycle check. See D25.

### 3.10 Progression / Era System
- **Purpose:** Track current era and enforce the advancement gate that introduces each era's new mechanic.
- **Responsibilities:** Evaluate advancement conditions; transition eras; toggle which content/mechanics are active; signal that a new verb has arrived (so the city becomes "re-optimizable").
- **Dependencies:** Stats backbone (advancement conditions are queries over stats), Content Registry, Tech.
- **Owns:** Current era and advancement progress (CityState).
- **Interactions:** Emits EraAdvanced — a high-value event many systems and the UI listen to (new buildings appear, new threats arm, tutorials reveal windows). Era is a *gate and a lens*, not a multiplier.
- **Built (M10) — implementation note (D26, D27):** shipped in `content/eras/` (the ladder), `systems/eras/` (the `advanceEra` transaction, the statistics-query condition adapters, the query API), a minimal era panel, and a `state/eraNotifications` bus subscriber for the reveal banner. The system is deliberately thin: it owns the current era id and the transaction, and nothing else — every reveal is other content gating itself on a new `eraAtLeast` **Requirement**, so a new era is a data row. The advancement gate is GDD §55's core + any-N-of-M, with the menu entries evaluated *entirely* through `systems/stats/queries` over the per-run aggregate; this narrows D24's "nothing reads stats" to "the era gate is the single sanctioned reader". Advancing is an ordinary intent, so it is deterministic and offline-safe (offline replay deliberately never advances an era). The era's headline mechanic in the shipped Town is **zoning** (D27) — signed building-to-building adjacency rules, gated per rule by era, that re-score every tile the moment the era arrives. `eraTicks` (M8's reserved seam) is now populated. See D26–D28.

### 3.11 Resilience / Threat System (a "Global System")
- **Purpose:** The "weather, not war" rhythm — telegraphed, recoverable, absence-safe threats that test the city.
- **Responsibilities:** Schedule threats (clock-driven), telegraph them with lead time, apply their effects *as modifiers* during the event, resolve and clean up, and remain absence-safe (pause/decay/wait when the player is away).
- **Dependencies:** Clock (scheduling), Modifier Stack (effects are modifiers — e.g. "−20% farm output"), Spatial (area effects, what's protected), Economy/Citizens (what's stressed).
- **Owns:** Active/scheduled threat state (CityState; reserved slots for weather/season state).
- **Interactions:** The **first concrete instance of the Global System interface** (onTick, subscribes, pushesModifiers, emits). Weather, seasons, and disasters are later instances of the *same* interface — proving the seam works before the features exist.

### 3.12 Event Bus (core service, used by all)
- **Purpose:** Decoupled communication. Systems emit domain events; any number of subscribers react.
- **Responsibilities:** Reliable in-process publish/subscribe within a tick; ordered, synchronous delivery so the sim stays deterministic.
- **Semantics (D7):** delivery is **synchronous, within-tick, and read-only**. A subscriber **may not emit further events** (no in-tick cascades — bounded, terminating, deterministic) and **may not mutate game state** (the subscriber receives a read-only view). State changes happen only in the systems' tick phases and via intents; subscribers *observe* (stats, achievements, telemetry) or *queue an intent for the next tick* if they need to act. This is enforced **structurally by the subscriber API**: a handler receives only the event value and returns nothing, so it is handed no game-state reference to mutate, and `simulate()` returns events as plain data rather than depending on the bus. That structural read-only API — not a lint rule — is the guarantee today. A *dedicated lint rule* that additionally bans a subscriber re-emitting is deferred until the subscriber layer exists (M8 / stats); adding it before there are real subscribers would be speculative.
- **Dependencies:** None.
- **Owns:** Nothing persistent — it's a conduit. Events themselves are transient (not part of saved state).
- **Interactions:** Every system both emits and subscribes. This is *the* mechanism that lets new behavior be added without editing emitters (achievements, quests, weather, analytics are all subscribers).

### 3.13 Modifier Stack (core service, used by all computed numbers)
- **Purpose:** Compute every derived number as an application of modifiers from many sources, traceably.
- **Composition rule (D4):** **additive within a type, then multiplicative across types.** Each modifier declares its *type* (e.g. "production %", "happiness %") and contributes additively to that type's factor; the per-type factors then multiply together: `final = base × (1 + Σ adjacency%) × (1 + Σ tech%) × (1 + Σ happiness%) × …`. This is predictable, resists runaway compounding (you can't stack twenty independent ×1.1s), and yields a clean breakdown ("+30% from adjacency, +20% from tech"). Flat/absolute modifiers and hard overrides (e.g. a disaster disabling a district) are distinct types with defined precedence.
- **Responsibilities:** Register modifier sources (adjacency, tech, happiness, weather, prestige, challenge), each tagging its type; combine per the rule above; expose the breakdown for the legibility UI.
- **Dependencies:** None (sources push into it).
- **Owns:** The active modifier set (derived from state each tick, not stored).
- **Interactions:** Production rates, happiness, growth, storage caps, threat frequency all flow through it. Adding a "global effect" feature = adding a modifier source. *This is the single most important extensibility mechanism for an idle game.*

### 3.14 Save / Persistence System
- **Purpose:** Durable local storage of game state with safety and forward-compatibility.
- **Responsibilities:** Serialize/deserialize layered state; stamp and check schema version; run migrations; keep rolling backups; drive autosave cadence; capture last-played timestamp for offline calc.
- **Dependencies:** Storage adapter (Tauri FS / web storage), all state layers (read-only at serialize time).
- **Owns:** Save-file format, version, and migration chain.
- **Interactions:** Reads the full state tree on save; reconstructs it on load; hands the elapsed-time delta to the Offline Progress flow.

### 3.15 Offline Progress System
- **Purpose:** Reward absence without punishing it — compute what happened while the player was gone.
- **Responsibilities:** On load, take elapsed real time, convert to ticks, **fast-forward the same `simulate()` used live** (capped per the GDD catch-up buffer), and produce a "Welcome Back" summary.
- **Dependencies:** Save (elapsed time), Simulation Core (the tick step it reuses), Clock (fast-forward).
- **Owns:** Nothing of its own — deliberately. It is a *driver* of the existing sim, not a parallel implementation. This is the architectural payoff of the headless deterministic core.
- **Interactions:** Feeds the return-summary UI. Absence-safe threat handling lives here in coordination with Resilience.

### 3.16 Statistics & Event Backbone (build early)
- **Purpose:** The measurement layer everything else queries — per-run and lifetime aggregates.
- **Responsibilities:** Subscribe to domain events; maintain **rolled-up aggregates** (production totals/rates, peak population/happiness, district counts, time-per-era, threats weathered, efficiency) *plus* a **bounded in-memory ring buffer** of recent samples that powers live graphs; expose queries for graphs, summaries, and condition checks.
- **Storage model (D3):** It is *not* a full event-sourced log. **Aggregates are persisted** (per-run in CityState, lifetime in MetaState); the **ring buffer is transient** (fixed size, in-memory, not saved — recent history is for live graphs, not durable record). This keeps saves small and bounded while still giving the data-loving audience real-time trends. The cost is acknowledged: a metric not captured in an aggregate cannot be recomputed after the fact, so the aggregate set must be chosen deliberately up front (and extending it is additive — a new subscriber, no migration).
- **Dependencies:** Event Bus (its sole input — it is a pure read-only subscriber, per D7).
- **Owns:** The aggregate stat store (saved) and the ring buffer (transient).
- **Interactions:** Achievements, Optimization Goals/City Rating, Challenges, the Era advancement gate, and future Prestige are **all queries over this one dataset**. Building it first means those features are additive, not retrofits.
- **Built (M8) — implementation note (D24):** shipped in `systems/stats/` (aggregator reducer, immutable ring buffer, query API) + `state/statistics.ts` (the transient ring subscriber). The persisted aggregates are folded by a read-only **stats tick step** that observes the tick's events, *not* by a bus subscriber — because offline replay threads real ticks without touching the bus, so an in-tick fold is what keeps live play, offline replay, and the determinism test accruing identically while the aggregates live in saved state (D3/§6.8). The aggregate is write-only w.r.t. the sim (no step reads it → it can't influence determinism; a regression test proves it). The ring buffer is the literal D7 bus subscriber and is never saved. See D24.

### 3.17 Achievement System
- **Purpose:** Meaningful goals that teach and reward optimization.
- **Responsibilities:** Evaluate achievement conditions (queries over the stats backbone); unlock and surface them.
- **Dependencies:** Stats backbone (read), Event Bus (triggers re-evaluation), Content Registry (achievement defs as data).
- **Owns:** Unlocked-achievement set (MetaState — survives prestige).
- **Interactions:** Pure subscriber/reader. Never modifies the core — exactly the GDD's "subscriber test."

### Dependency summary (who reads whom at runtime)
```
ContentRegistry ──► (everyone reads definitions)
Clock ──► TickEngine ──► [Production, Citizens, Placement, Resilience, ...] (ordered)
Production ──► Economy ;  Economy ──► Citizens(food), Tech(RP), Resilience(reserves)
Placement ──► Production(adjacency), Citizens(housing), Resilience(area)
ModifierStack ◄── (adjacency, tech, happiness, threats, prestige) ;  ──► (all computed numbers)
EventBus ◄──► (every system emits/subscribes)
Stats ◄── EventBus ;  Achievements/Goals/Challenges/Era-gate ──► Stats (query only)
Save ◄── (all state) ;  Offline ──► TickEngine (fast-forward)
```
**No cycles:** computation flows down through the modifier stack; coordination flows sideways through the event bus. That separation is what prevents the circular-dependency risk (§12).

---

# 4. Application Structure

The folder structure encodes the layering of §2 and the feature-first principle of §1.5. The goal: a developer or AI agent can locate any concern by name, and changing one system touches one folder.

```
src/
├── main.tsx                    # entry: mounts React, wires stores to the engine
├── app/                        # app shell, routing between the 3 windows, providers
│   ├── App.tsx
│   ├── windows/                # Build / Manage / City window roots
│   └── layout/                 # persistent HUD, window switcher, frame
│
├── engine/                     # SIMULATION CORE — pure TS, no React import ever
│   ├── clock/                  # simulation clock, tick scheduler, fast-forward
│   ├── eventBus/               # publish/subscribe
│   ├── modifiers/              # modifier stack + sources contract
│   ├── spatial/                # grid + queryable spatial service
│   ├── rng/                    # seeded deterministic RNG
│   ├── registry/               # content registry loader + lookup
│   └── simulate.ts             # the pure step: nextState = simulate(state, intents, dt)
│
├── systems/                    # GAME SYSTEMS — pure TS, one folder per system
│   ├── economy/                # resources, rates, storage, contribution breakdown
│   ├── production/             # producers, recipes, efficiency
│   ├── placement/              # board ops, adjacency, districts, logistics
│   ├── inventory/             # bought-not-placed buildings
│   ├── citizens/               # pool, assignment, happiness, skill, automation
│   ├── tech/                   # research DAG, unlocks, keystone forks
│   ├── progression/            # eras, advancement gate
│   ├── resilience/             # threats (first GlobalSystem instance)
│   ├── stats/                  # event-sourced stat backbone
│   ├── achievements/           # subscriber over stats
│   └── globalSystem.ts         # the GlobalSystem interface (weather/seasons later)
│
├── state/                      # STATE / BINDING — Zustand stores + selectors
│   ├── stores/                 # gameStore (sim-backed) + uiStore (view-only)
│   ├── selectors/              # memoized derived reads grouped by domain
│   └── intents/                # intent definitions dispatched from UI → sim
│
├── content/                    # DATA — all content definitions (no logic)
│   ├── resources/              # TS typed-data modules (D6), JSON-serializable shape
│   ├── buildings/
│   ├── recipes/
│   ├── tech/
│   ├── terrain/
│   ├── events/                 # threats/weather defs
│   └── achievements/
│
├── persistence/                # save/load, versioning, migrations, backups
│   ├── schema/                 # versioned save shapes + migration chain
│   ├── storage/                # adapter: TauriFsAdapter | WebStorageAdapter
│   └── autosave/               # cadence + backup rotation
│
├── ui/                         # REUSABLE presentational components (dumb)
│   ├── components/             # Button, Panel, Bar, Badge, Popover, Tooltip...
│   ├── overlays/               # adjacency/logistics/happiness heatmaps
│   └── hooks/                  # view hooks (selectors → render), animation glue
│
├── utils/                      # pure cross-cutting helpers (geometry, format, ids)
│
└── types/                      # shared TypeScript types/contracts (data shapes)

tests/                          # Vitest — mirrors src/ structure
├── systems/                    # economy/citizen/placement sim tests (pure, fast)
├── persistence/                # round-trip + migration tests
└── ui/                         # component + intent-dispatch tests
```

### Why organized this way

- **`engine/` and `systems/` import no React, ever.** This is enforced (lint boundary). It is the physical manifestation of §1.1 — the headless sim is *a different part of the tree* from the UI, so the boundary can't erode by accident.
- **Feature-first under `systems/`.** Everything about citizens is in `systems/citizens/`. An AI agent told "modify worker assignment" opens one folder. This minimizes the context needed to make a change correctly — directly serving the AI-friendliness goal.
- **`content/` is pure data, separate from `systems/`.** Content and the code that interprets it live apart, so adding a building is a data edit and balancing is a data edit — never a logic edit. This is the data-driven principle made structural.
- **`state/` is the only bridge.** Stores, selectors, and intents are the *sole* meeting point of React and the sim. Concentrating the bridge in one place keeps both sides clean and makes the data flow auditable.
- **`ui/` components are "dumb."** They take props and emit callbacks; they don't reach into stores directly. Window roots wire selectors to dumb components. This keeps components reusable and testable, and keeps game logic out of the view.
- **`tests/` mirrors `src/`.** Predictable test location per system; the headless systems get fast pure tests, the UI gets render/intent tests, persistence gets round-trip tests.
- **`types/` holds shared contracts.** The data shapes the layers agree on, in one place, so the boundary contracts are explicit and greppable.

**The payoff:** clarity (you know where things are), locality (changes stay in one folder), and enforceable boundaries (the import rules make the architecture self-defending instead of relying on discipline).

---

# 5. State Management Strategy

The central rule: **the simulation owns game truth; Zustand exposes it; React reads it.** Zustand is the binding layer (§2), not a parallel state authority. This section defines what lives where and how Zustand is used effectively.

### 5.1 Two stores, by ownership not by feature
- **`gameStore` (sim-backed):** holds the canonical, serializable game state (the layered Meta ▸ World ▸ City ▸ Entity tree). It is mutated **only** by the tick engine and by applying intents — never directly from a component. It is the single source of truth and the thing that gets saved.
- **`uiStore` (view-only):** holds ephemeral presentation state that is *never saved and never affects the sim* — which window is active, selected building, hover target, camera pan/zoom, open popovers, current overlay, blueprint-mode toggle.

**Why split them:** Game truth and view state have completely different lifetimes and persistence needs. Mixing them is how save files end up containing "which tooltip was open" and how a UI tweak accidentally corrupts the economy. Separation makes "what gets saved" trivially obvious (everything in `gameStore`, nothing in `uiStore`).

### 5.2 What belongs in global state (gameStore)
Anything that is part of the simulation and must survive a reload: resource balances and rates, the building grid and entity components, the citizen pool/assignments/happiness, tech unlocks, era/progress, inventory, active threats, per-run stats, and the Meta layer (lifetime stats, unlocks, achievements, settings).

### 5.3 What belongs in local component state
Truly transient, single-component concerns that don't even rise to `uiStore`: an input field's draft value, a dropdown's open/closed flag, an in-progress drag gesture before it commits. **If two components need it, it goes to `uiStore`; if it must survive reload, it goes to `gameStore`; otherwise it stays local.** This decision tree keeps state at the lowest scope that works.

### 5.4 Derived state and computed values
Derived numbers — net rates, time-to-full/empty, efficiency %, adjacency bonus totals, the contribution breakdown, "is this affordable," badge counts — are **computed via memoized selectors, not stored.** They are functions of base state.

**Why derive, not store:** Storing derived values means keeping them in sync on every change — the classic source of "the UI says +6/s but the resource isn't moving" bugs. Deriving guarantees consistency by construction. The modifier stack (§3.13) is the canonical example: a final rate is *always* recomputed from its sources, and the same computation produces the human-readable breakdown — one source of truth for both the number and its explanation.

### 5.5 Selectors: the read contract
React components subscribe through **narrow, memoized selectors** (e.g. "the wood row's amount + rate + cap"), not by reading the whole state object.

**Why:** Selector granularity is the performance lever for an idle game that updates many numbers every tick (§7, §12). A component that selects only the wood row re-renders only when wood changes — not on every tick of every resource. Coarse subscriptions would re-render the whole tree each tick and tank the framerate. Selectors are also the seam where memoization lives.

**The granularity guarantee depends on structural sharing (D2).** Because the tick produces the next state immutably *with structural sharing* (§7.2), unchanged branches keep their object identity. A selector that returns a derived object (e.g. the "wood row") must therefore either select **primitive fields** or use a **shallow/custom equality** check, so identical content doesn't read as a change. Without that discipline a fresh top-level state each tick would re-run every selector — so this is a stated rule, not an assumption: *select primitives or compare by value.*

### 5.6 Intents: the write contract
The UI never mutates `gameStore` directly. It **dispatches intents** ("placeBuilding at lot X", "assignWorker to building Y", "buyBuilding Z"). Intents are validated and applied by the systems layer, producing the next state.

**Why:** A single, defined set of write operations is what makes state predictable, testable, and replayable, and it's the granularity for the deterministic replay that powers seeded challenge runs. If components could write freely, none of that would be possible.

**Undo/redo is deliberately narrow (D5).** Undo applies to **spatial actions only** — place/move/remove revert *the entity* (restore prior position, return to inventory, etc.). It does **not** roll back the economy, which keeps ticking; there is no full state-snapshot time-travel. This matches what the player actually wants ("I didn't mean to put it *there*") without building an expensive snapshot/replay system whose result would be ambiguous in a live simulation anyway. Undo is therefore an inverse-spatial-intent stack, not a state-history stack.

### 5.7 Persistent state
Persistence reads the `gameStore` tree directly — because the store *is* the serializable state, saving is "snapshot the game state, stamp a version, write it." `uiStore` is deliberately excluded. (Details in §8.)

### 5.8 How Zustand is used effectively — summary of conventions
- One sim-backed store, one view store; never more authorities.
- Mutations only via the tick engine and intent appliers; components are read-only consumers plus intent dispatchers.
- Always subscribe through memoized selectors at the finest sensible granularity.
- Keep derived values out of the store; compute in selectors.
- Keep the store's state plain and serializable (no class instances, no functions in state) so it saves cleanly and time-travels for debugging.

---

# 6. Data Models

The major entities, described **conceptually** — what information each holds and why. No interfaces are defined yet (that is a later, implementation-pass concern). Two kinds of data exist and must not be confused:

- **Definitions (content, immutable, shipped):** the *template* for a kind of thing — what a Sawmill *is*. Lives in `content/`, loaded by the registry, referenced by string ID.
- **Instances (state, mutable, saved):** a *specific* thing in the player's world — *this* Sawmill at lot 12 with 2 workers. Lives in `gameStore`, gets saved.

Keeping definition vs. instance separate is what makes content data-driven and saves small (an instance stores its def ID, not a copy of the def).

**Definition authoring format (D6):** definitions are written as **TypeScript typed-data modules** for the MVP — plain data objects, no logic — so we get compile-time validation and excellent AI-authoring ergonomics (a malformed building won't compile). They are authored in a **JSON-serializable shape** (no functions, no class instances), so when the mod seam (§10) lands we can add a *runtime JSON loader* that feeds the same registry with no engine change. Until then, the §12.7 startup validation still runs (string-ID references resolve, recipes reference real resources) to catch the errors types can't.

### 6.1 Resource
- **Definition:** id, display name, icon, tier (primary/secondary/advanced/luxury/special), role, base storage behavior, whether it's a flow resource (e.g. power) vs. a stockpile.
- **Instance/state:** current amount, current cap, current net rate, and the contributing sources for its breakdown.
- **Why:** Resources are the spine of the economy; separating the catalog (what kinds exist) from the live ledger (how much you have) lets new resources be added as data and lets the ledger stay a thin, savable record.

### 6.2 Building (Entity + Components)
- **Definition (the §33 schema):** id, name, category, footprint, placement rules, inputs, outputs, worker curve (required/optimal/max), upkeep, adjacency profile, range, upgrade path, nuisance, and which **components** it has.
- **Instance/state:** def ID, position on the grid, orientation, assigned worker count, current efficiency/running state, component runtime state (e.g. Storage's contents, Damageable's health), and attached workforce skill.
- **Why composition:** An entity is `{ id, position, defId, components }`. A decoration is "ServiceAura, no Producer"; a damaged building "gained a Damageable state"; a trade post "has a TradePartner." New behavior is a new component + system, bolted on without touching existing entities — the GDD's Principle 2 made concrete.

### 6.3 Citizen Pool (not individual citizens)
- **State:** total population, assigned vs. idle counts, aggregate happiness, and aggregate workforce-skill distribution (specialization mix + experience), with skill attached to *workers/assignments* so relocation preserves it.
- **Why a pool, not entities:** The GDD is explicit — named individuals are charming at 5 and a spreadsheet of misery at 150. Modeling population as aggregate counts keeps every decision glanceable and the data tiny, and keeps assignment "set-and-forget."

### 6.4 Inventory Item
- **State:** building def ID + quantity of unplaced copies.
- **Why minimal:** An unplaced building has no position or runtime state yet — it's just "you own N of this def, waiting to be placed." Keeping it a count keeps the purchase≠placement seam cheap.

### 6.5 Tile / Lot (the board)
- **Definition:** terrain types and their rules (buildable, gates, node yields, adjacency flavor).
- **State:** the grid of lots — per lot: terrain type, resource node (with finite slots), occupancy (which entity, or empty), and district membership.
- **Why:** The map is "the first constraint, not a blank grid." The grid is the spatial source of truth that the Spatial Service queries; terrain-as-data makes future biomes additive.

### 6.6 Technology Node
- **Definition:** id, branch, tier, prerequisites (the DAG edges), cost, node type (unlock vs. modifier vs. keystone fork), and effects (what it unlocks or which modifier it pushes).
- **State:** unlocked set + chosen fork branches.
- **Why:** Tech-as-data with string-ID prereqs makes the tree a content artifact, not code; effects expressed as "unlock content" or "push modifier" keep tech purely additive.

### 6.7 Threat / Event
- **Definition:** id, trigger conditions/cadence, lead-time (telegraph), the modifiers it applies while active, area of effect, and resolution/recovery rules.
- **State:** scheduled/active threats with their remaining duration and progress.
- **Why:** Threats are data + the GlobalSystem interface; weather/seasons/disasters are later defs of the same shape. Effects-as-modifiers is what keeps them additive and absence-safe.

### 6.8 Save File (layered state)
- **State:** schema version + the layered tree: **MetaState** (lifetime stat *aggregates*, unlocks, achievements, settings, reserved meta-currency slot) ▸ **WorldState** (container for one-or-many cities) ▸ **CityState** (map, resources, entities, citizens, tech, era, threats, per-run stat *aggregates* — the prestige-resettable run) ▸ **EntityState** (per-building/per-pool detail). Plus a last-played timestamp and reserved optional slots (weather/season state, quest log). **Not saved:** the transient stats ring buffer (D3) and all `uiStore` view state.
- **Why layered by lifetime:** Prestige = clear CityState, keep MetaState. Multiple cities = WorldState holds an array. Reserved slots mean future features slot in with no save break. This is the structural enabler for half the future-feature list.

**Cross-model note:** Definitions reference each other by string ID (a building's recipe ID, a tech's unlock ID, a terrain's node ID). Instances reference definitions by ID and each other by instance ID. **No model embeds another's full data** — this keeps saves compact, avoids duplication, and means a content change updates everywhere at once.

---

# 7. Game Loop Architecture

The simulation advances by **discrete, fixed-size ticks at 1 tick/sec (D1)**, decoupled from how often the screen redraws. The loop is the heartbeat that turns the GDD's interlocking sub-loops into running software. The fixed `dt` is non-negotiable — it is what makes offline catch-up *identical* to live play (§7.4) rather than an approximation.

### 7.1 The tick — the unit of simulation
Each tick, the engine runs `nextState = simulate(state, intents, dt)`:
1. **Apply queued intents** (player actions since last tick: placements, assignments, purchases).
2. **Resolve production** — each producer computes its effective rate through the modifier stack and emits resource deltas.
3. **Reconcile the economy** — apply deltas, enforce caps (overflow wasted), update net rates.
4. **Advance population** — growth/decline toward housing capacity per food + happiness.
5. **Update derived city stats** — happiness, district effects, service coverage.
6. **Run global systems** — threats (and later weather/seasons) tick, telegraph, apply/lift modifiers.
7. **Emit events** — for the stats backbone and any subscribers.

The order is fixed and deterministic. The same function, fed the same state and intents, always produces the same result — the property that makes offline catch-up trustworthy and tests possible.

### 7.2 Production updates vs. UI updates — decoupled cadences
- **Simulation cadence:** the sim ticks at a fixed logical rate (the economic truth), independent of rendering.
- **UI cadence:** React re-renders on a throttled schedule driven by selector changes, *not* once per tick per number.

**Why decouple:** The economy ticks every second logically, but the player can't perceive — and the GPU shouldn't pay for — a full re-render driven by raw tick output. Throttling the *view* while the *sim* runs at full fidelity keeps numbers correct and the interface smooth. This is also why selectors are granular (§5.5): only changed values trigger re-renders.

**Where the tick runs (D2):** on the **main thread**. At 1/sec the per-tick work is small, so a Worker's isolation isn't worth its serialization boundary for the MVP — the headless sim keeps the Worker *option* open (nothing depends on `window`), but we don't take it now. The tick produces the **next state immutably with structural sharing**: branches that didn't change keep their object identity, so granular selectors (§5.5) see no change and skip re-rendering. This is the mechanism that makes the "only changed values re-render" claim actually true rather than aspirational.

### 7.3 Animation vs. simulation
Motion-driven animations (a meter climbing, a building appearing, citizens walking to work) are **presentation interpolations toward sim state**, never the source of truth. The sim says "wood is now 240"; the bar animates from its old displayed value to 240. If an animation is interrupted or skipped (e.g. after offline catch-up), the displayed value still snaps correctly to sim truth.

**Why:** Animation that *is* state breaks the moment you fast-forward (offline) or load a save. Animation that *chases* state is always correct and degrades gracefully.

### 7.4 Offline calculations
On load, the engine takes elapsed real time, converts it to a whole number of 1-second ticks, and **replays the same fixed-`dt` `simulate()` step forward** (capped at the catch-up buffer), then shows a "Welcome Back" summary. There is **no separate offline formula and no coarser offline step (D1)** — fixed-`dt` replay is the *only* thing that produces results identical to live play across the economy's nonlinearities (storage caps, the population growth/decline gate, threat thresholds). The cap, not a bigger step, is the cost control: at 1/sec an 8h cap is ~29k ticks, which replays in well under a second. Threats that would have triggered while away are handled absence-safely (paused/decayed/waiting), per the Charter.

**Why this matters technically:** A separate offline approximation — *or a coarse-`dt` shortcut* — is the single most common source of idle-game exploits and "online and offline disagree" bugs, precisely because the economy is nonlinear and a big step skips the caps and thresholds a fine step would hit. Reusing the live step at the same `dt` eliminates the whole bug class by construction.

### 7.5 Event scheduling
Time-based things (threats, future seasons/weather, scheduled events/quests) are scheduled against the **simulation clock**, not real-world time. The clock supports pause, speed, and fast-forward; scheduled events fire when the *sim* reaches their time, which is what makes them behave identically live and during catch-up.

**Why a single clock service:** If different features each read wall-clock time, offline and variable-speed play break inconsistently. One authoritative clock that everything reads is what keeps time-based features coherent across live, paused, sped-up, and fast-forwarded play.

### 7.6 The sub-loops, mechanically
The GDD's five sub-loops (production, population, spatial, research, resilience) are not separate loops in code — they are the *ordered phases of one tick* plus the player's intents between ticks. The "marginal-investment decision" is the player choosing which intents to dispatch; the tick resolves their consequences and surfaces the next bottleneck. That is the whole game, expressed as: **intents in → deterministic tick → state out → UI surfaces the next decision.**

---

# 8. Persistence Strategy

Saves must be **safe** (never lose a city), **forward-compatible** (a new build reads old saves), and **absence-rewarding** (offline progress on return). Persistence is local-only (no backend) behind a storage adapter so desktop and web behave identically.

### 8.1 What is saved
The entire `gameStore` layered tree (§6.8) and nothing from `uiStore`. Because game truth lives in one serializable place, "save" is "snapshot game state, stamp version, write." Plain-data state (no class instances, no functions) is what makes serialization reliable.

### 8.2 Auto-save philosophy
- **Save on meaningful change, throttled** — after significant intents (placement, purchase, era advance) and on a periodic timer, debounced so rapid actions don't thrash storage.
- **Save on app lifecycle events** — backgrounding, window close (Tauri lifecycle hooks; web `visibilitychange`/`beforeunload`).
- **Always stamp the last-played timestamp** so offline elapsed time is known on next load.

**Why:** The cozy audience must never fear losing progress. Frequent-but-throttled autosave plus lifecycle saves means the worst-case loss is a few seconds of play, without writing on every tick (which would wear storage and cost performance).

### 8.3 Save versioning
Every save carries a **schema version**. Loaders are tolerant: **ignore unknown fields, default missing ones.** Most additive changes (a new resource, a new reserved slot already present) need *no* migration at all because the format was designed to absorb them.

**Why:** Save-format rigidity is a classic forcer of rewrites in long-lived games. Tolerant loading plus reserved optional slots (meta-currency, weather/season state, quest log) means tomorrow's features fit into space that already exists.

### 8.4 Migrations
For genuinely breaking changes, a **migration chain** transforms an old save up one version at a time to current. Migrations are small, ordered, individually tested transforms.

**Why a chain, not ad-hoc upgrades:** A versioned, step-by-step chain means any old save reaches the present by composing known-good steps, and each step is independently testable. This keeps "can players load their 6-month-old city?" an answerable, regression-tested question rather than a hope.

### 8.5 Backups
Keep a **rolling set of recent backups** (and a pre-migration backup before any version upgrade). If a save is corrupt or a migration fails, fall back to the last good backup.

**Why:** Local single-player has no server safety net. Rolling backups plus pre-migration snapshots make corruption and bad migrations recoverable instead of fatal — essential for player trust with no cloud to restore from.

### 8.6 Offline progression (persistence side)
On load: read last-played timestamp → compute elapsed → hand the delta to the Offline Progress System, which fast-forwards the sim (capped) and produces the return summary (§7.4). The cap (the GDD's catch-up buffer) is enforced here so a months-away return doesn't simulate months.

**Why cap:** Uncapped catch-up both wrecks balance and could freeze the app simulating huge spans. The cap honors "absence is a gift, not an obligation" while keeping load fast and the economy sane.

### 8.7 Storage adapter
A thin adapter abstracts the backend: **Tauri filesystem** for the desktop build (real save files, easy backups), **IndexedDB/localStorage** for a web build. The game calls "save/load"; the adapter handles the medium.

**Why:** The GDD targets web-first with an optional desktop wrapper. An adapter means the persistence *logic* (versioning, migration, backups) is written once and runs on both, and a platform change never touches game code.

---

# 9. UI Architecture

The UI realizes the GDD's "one persistent frame, three swappable canvases" model. It is a **reactive view over sim state** (§2): it renders from selectors and dispatches intents, owning no game truth.

> Naming note: the GDD's three windows are **Build**, **Manage** (the resource/management dashboard), and **City**. The brief refers to this middle window as "Resources." They are the same window; this TDD uses the GDD's "Manage" but they are interchangeable.

### 9.1 The persistent frame
A single always-mounted shell holds:
- **The HUD (top bar):** curated key resources with net-rate arrows, citizen summary, current era, and any telegraphed threat warning. Always visible across all windows.
- **The window switcher (bottom tabs):** Build · Manage · City, with attention **badges** (unplaced buildings → City; idle citizens → Manage).
- **The active canvas:** the currently selected window, swapped in place.

**Why one frame:** Keeping global state glanceable at all times (HUD) lets each window focus on its single job without re-displaying everything — the core trick for being minimal *and* legible (GDD Risk 4). The player never feels they "left the game" to visit a menu.

### 9.2 Navigation
Window switching is **local view state** (`uiStore`), not routing in the URL sense — it's three canvases swapped behind one frame, with Motion transitions for continuity. Cross-window links matter: tapping a building in Manage jumps to it in City; an inventory badge jumps from Build to City. These links dissolve the "siloed windows" risk by making the three a single continuous city seen through three lenses.

**Why view-state navigation:** There's no deep-linking need in an offline single-player game; modeling windows as swappable canvases (not routes) keeps the persistent frame truly persistent and transitions smooth.

### 9.3 The three windows and their jobs
- **Build** — "what do I invest in?" Catalog → detail panel (with net-delta preview) → Buy → Inventory.
- **Manage** — "is my economy healthy, who works where?" Resource ledger + workforce + assignable-building list, with the contribution-breakdown popover (the key legibility feature).
- **City** — "where does everything go?" The lot grid, inventory tray, placement ghost with live bonus preview, overlay heatmaps, free/cheap relocation. **Undo/redo here is spatial-only (D5):** it reverses the last place/move/remove, not the economy.

Each window maps onto loop verbs (Build: buy/research; Manage: hire/assign/reserve; City: place/move/expand) — so the UI structure mirrors the gameplay structure, which makes both easier to reason about and extend.

### 9.4 Reusable components
A shared `ui/components` library of "dumb" presentational pieces used everywhere, ensuring one consistent interaction grammar (**Select → inspect → act**) and one color language (green surplus / amber caution / red deficit). Examples:
- **Resource chip / rate arrow**, **storage bar with cap & time-to-full**, **detail panel**, **stat row**, **badge**, **popover/tooltip**, **catalog card**, **worker stepper (−/+)**, **overlay heatmap layer**, **building ghost**, **welcome-back summary**.

**Why a shared library:** Reuse guarantees consistency (a resource always reads the same way in HUD, Build, and Manage), shrinks the surface to maintain, and makes the windows composable from known parts. Dumb components (props in, callbacks out) are independently testable and don't entangle game logic.

### 9.5 Components, selectors, and intents
Window roots are the "smart" layer: they pull data via selectors and pass it to dumb components, and they translate component callbacks into intents. Dumb components never touch stores directly.

**Why this split:** It keeps presentational components reusable and the data flow auditable (all reads via selectors, all writes via intents in the window roots). It's also the testing seam: dumb components tested with props, window wiring tested via dispatched intents.

### 9.6 Progressive disclosure (the minimalism engine)
Information is **layered and on-demand**: clean default views, richer detail on hover/select/overlay. The Manage window (the densest, highest-risk for minimalism) shows *rates and problems* by default, with breakdowns and per-building internals one tap away. Overlays (adjacency/logistics/happiness) keep the City board clean by default and rich on demand.

**Why:** This is the architectural answer to GDD Risk 4 (minimalism vs. legibility). Rather than choosing clean *or* informative, the UI defaults to clean and reveals depth on intent — serving both the casual snacker and the optimizer with one screen.

### 9.7 Responsive layout philosophy
Tailwind-driven, **content-priority responsive design**: the persistent HUD and active canvas always fit; secondary panels (category rail, detail panels, overlays) collapse or dock to edges on smaller viewports. The square grid and minimalist 2D language keep a future touch/mobile build open (interactions are select/drag/stepper — touch-friendly by design).

**Why:** Web-first with an optional desktop wrapper and a possible future touch build means layout can't assume a fixed size. Prioritizing the always-needed elements and progressively collapsing the rest keeps the game usable from a small window to a full desktop without separate layouts.

### 9.8 Animation (Motion)
Motion handles presentation only: window transitions, meter interpolation, placement feedback, ambient city life. All animation chases sim truth (§7.3) and is **interruptible/skippable** without affecting state — important after offline catch-up, where many values jump at once.

---

# 10. Extensibility

The architecture is **additive by construction** (GDD §79): new features arrive as *data, components, subscribers, or modifiers at the edges* — never by editing the systems already in place. Three tests gate every core design:

1. **Data test** — can new content be added as a data definition with no new code? (decorations, biomes, trade goods, mods)
2. **Subscriber test** — can new behavior be added by subscribing to existing events, without touching emitters? (quests, weather, achievements)
3. **Reset test** — can the run be torn down and rebuilt with meta preserved? (prestige, multiple cities)

If a proposed core change fails any test, it's the wrong change. Here's how today's structure carries tomorrow's features:

| Future feature | Carried by | What today's architecture already provides |
|---|---|---|
| **Prestige** | Layered state + headless sim + stats | Clear CityState, keep MetaState; reserved meta-currency slot; the sim is instantiable, not a singleton. |
| **Weather** | GlobalSystem + modifier stack + clock | Threats are the first GlobalSystem; weather is another def pushing modifiers; weather-state slot reserved. |
| **Seasons** | Clock + modifier stack | Clock exposes time-of-year; effects are modifiers; season-state slot reserved. |
| **Disasters** | GlobalSystem + Damageable component + spatial | Same shape as threats; entities support a damage component; spatial service handles area effects. |
| **Quests** | Event-bus subscriber + stats | Pure subscriber over the stat/event stream; a generic objective+reward framework. |
| **Trade** | GlobalSystem + TradePartner component + reserved Gold | Resource transactions via a common interface; trade post is an entity with one new component. |
| **Multiple cities** | Per-instance sim + WorldState container | No global singletons; WorldState already holds a city; run N sim instances. |
| **Modding** | Data-driven registry + event-bus API | Content is data + string IDs; mods are additional data folders; a stable hook API is exposed later. |

**Why it works:** The seven core mechanisms (registry, components, headless sim, event bus, modifier stack, layered state, clock/spatial services) were chosen precisely because that diverse feature list **collapses onto a small set of shared patterns**. A feature that looks like a big new system is, structurally, "register a GlobalSystem," "add a component + its system," "push a modifier source," or "add a data folder." That is what lets development proceed as independent milestones: each future system fills a seam that already exists rather than cutting a new one.

**Build the seams now, defer the features.** We build the registry, components, headless sim, bus, modifier stack, layered saves, and clock/spatial services in the MVP (cheap early, ruinous to retrofit). We do **not** pre-build weather/seasons/prestige/mods — only keep their seams open (reserved slots, the GlobalSystem interface, per-instance sim). No abstraction exists without a named future consumer (anti-architecture-astronaut rule).

---

# 11. Development Principles

Engineering guidelines for the project. Each is chosen because it directly protects maintainability of *this* game — two deep systems that must stay one, accreting features for years.

1. **One responsibility per system.** Each system owns one slice of behavior and one slice of state. *Why:* Single responsibility means a change has one home and one blast radius — the precondition for milestone-by-milestone work and for an AI agent making a correct change from limited context.

2. **No system reaches into another's internals.** Coordinate via events and shared services; read via selectors. *Why:* Direct cross-system calls create hidden coupling and cycles (§12). The event bus + modifier stack make collaboration explicit and additive, so new behavior subscribes instead of editing.

3. **Avoid duplicated logic — one computation, one place.** Especially: never write "offline math" separate from live math, and never store a derived value you could compute. *Why:* Duplicated logic drifts apart; the two copies disagree; you get the classic idle-game desync bugs. The headless sim and the modifier stack exist to keep each rule singular.

4. **Prefer composition over inheritance.** Entities are components; behavior is added as a component + system. *Why:* Cross-cutting future features (disasters, trade, power) break inheritance trees but slot cleanly into composition. Composition keeps the entity model open.

5. **Data over code for content.** New buildings/resources/techs/terrain/events are data definitions referenced by string ID, never `if (type === …)` branches. *Why:* Content-in-code is the top cause of "major refactor." Data-driven content makes balancing and half the future list a data edit.

6. **Feature-first organization, narrow public surfaces.** Group by system; expose a small, deliberate API per module. *Why:* Locality (everything about citizens in one folder) plus narrow surfaces (a small contract to learn) is what keeps changes local and the codebase navigable — for humans and AI alike.

7. **Keep components small and dumb.** Presentational components take props and emit callbacks; smart wiring lives in window roots. *Why:* Small dumb components are reusable, testable, and keep game logic out of the view, so a UI change can never corrupt the sim.

8. **The sim never imports React; the UI never owns game truth.** Enforced as a lint boundary. *Why:* This single rule is what guarantees headless testing, reliable offline catch-up, and a UI you can redesign safely. It's the architecture's backbone — make it impossible to violate by accident, not just discouraged.

9. **Determinism is sacred.** No `Date.now()`, no unseeded randomness inside the sim; time and RNG are injected. *Why:* Determinism is what makes offline catch-up trustworthy, tests assertable, and challenge runs replayable. One stray `Date.now()` silently breaks all three.

10. **State is plain, serializable data.** No class instances or functions in saved state. *Why:* Plain data serializes reliably, migrates predictably, and can be inspected/time-traveled in debugging. Behavior lives in systems, not in state.

11. **Reserve seams, defer features.** Leave reserved save slots and interfaces for named future systems; don't build the features early. *Why:* The seams are cheap now and ruinous to retrofit; the features are expensive and speculative. This is the balance between extensibility and not over-engineering.

12. **Every number is traceable.** Computed values flow through the modifier stack and expose their breakdown. *Why:* Pillar 5 (legibility) is a *requirement*, and traceability is also a debugging superpower — "why is this number this?" is answerable in code and in the UI from the same source.

---

# 12. Risks

Architectural risks and the strategies that defend against them. These are *technical* risks; the GDD owns the design risks.

### 12.1 State complexity / performance under per-tick updates
- **Risk:** An idle game updates many numbers continuously; naive state and rendering re-render the whole tree every tick and the framerate collapses, especially in a large late-game city.
- **Strategy:** Decouple sim cadence from UI cadence (§7.2); subscribe through **granular memoized selectors** so only changed values re-render; derive instead of store (§5.4); keep the hot tick path in plain TS untouched by React. Profile the late-game city size early (a synthetic large save) rather than discovering the cliff at ship.

### 12.2 Balancing performance vs. fidelity in offline catch-up
- **Risk:** Fast-forwarding many ticks on load could freeze the app; a coarse shortcut would reintroduce the desync/exploit bug class.
- **Strategy (D1):** Always replay at the **same fixed 1s `dt`** — never a coarser step, since the economy's nonlinearities make coarse steps non-equivalent. The **cap** (§8.6) is the sole performance lever: at 1/sec the capped window is tens of thousands of ticks, which replays in a fraction of a second, so freezing is a non-issue. Show a brief "catching up" state only if the capped replay is ever perceptible. If we later prove a span genuinely needs acceleration, the *only* sanctioned approach is increasing the cap-window's tick batching with test-proven identity — not a coarser `dt`.

### 12.3 Save compatibility across a long-lived game
- **Risk:** Players keep cities for months; a format change orphans their saves or a bad migration corrupts them.
- **Strategy:** Tolerant loading (ignore unknown / default missing), reserved optional slots so additive features need no migration, a tested step-by-step migration chain, and pre-migration + rolling backups (§8.3–§8.5). Treat "load a save from version N−k" as a standing regression test with fixture saves.

### 12.4 Circular dependencies between systems
- **Risk:** Production needs citizens, citizens need housing, housing affects production… direct calls create cycles that defeat testing and tangle the build.
- **Strategy:** Enforce the flow rule (computation flows *down* through the modifier stack; coordination flows *sideways* through the event bus) so systems never import each other's internals (§3 dependency summary, Principle 2). A lint boundary forbids the imports that would create cycles. The fixed tick order resolves "who runs first" deterministically instead of via call chains.

### 12.5 The UI/sim boundary eroding over time
- **Risk:** Under deadline pressure, someone reads `Date.now()` in the sim, or a component mutates state directly, or game logic creeps into a component — and the headless/deterministic guarantees quietly rot.
- **Strategy:** Make violations *mechanically impossible*: lint rules banning React imports in `engine/`/`systems/` and banning store mutation outside intent appliers; a "no `Date.now()`/`Math.random()` in sim" rule. Determinism and the boundary are protected by tooling, not vigilance.

### 12.6 Modifier stack ordering / correctness
- **Risk:** As modifier sources multiply (adjacency, tech, happiness, weather, prestige, challenge), unclear composition produces wrong or unexplainable numbers, or lets bonuses compound out of control.
- **Strategy (D4):** Fix the composition as **additive within a type, then multiplicative across types** (§3.13), so combination is order-independent *within* a type and has a single defined order *across* types (with flat/override types at defined precedence). Test the composition directly. Make the stack's breakdown the *same* data the UI shows, so a wrong number is visibly wrong in the breakdown. Add a new source as data/registration that tags its type — never by editing the formula.

### 12.7 Content/data validation
- **Risk:** Data-driven content means a malformed building/tech/recipe (bad ID reference, impossible recipe) can break the game at runtime instead of compile time.
- **Strategy:** Validate the content registry at load (resolve all string-ID references, check schema shape) and fail loudly in development; treat content as testable (a test that every recipe's inputs/outputs reference real resources, every tech prereq exists). Catch content errors at startup, never mid-play.

### 12.8 Scope (two deep systems + era mechanics)
- **Risk:** The GDD's own top risk (Risk 6) is technical too: building both deep systems plus per-era mechanics is large for an indie/AI-assisted effort.
- **Strategy:** The seams make features additive, so the build is *sliceable* into independent milestones (engine → economy → placement → citizens → tech → eras → resilience → polish), each shippable and testable on its own. Build the stats backbone and seams first so later systems are queries/additions, not rewrites. Defer every feature whose seam is open.

---

## Closing note — Milestone-readiness

Because every system owns its state behind a narrow surface, communicates through the event bus, computes through the modifier stack, and persists through layered versioned saves, the project can be broken into **independent milestones without architectural redesign**. A suggested slicing (each builds on the seams, none requires reworking the last):

1. **Engine + seams:** clock, tick, event bus, modifier stack, spatial service, content registry, RNG, layered state + versioned save skeleton, stats backbone.
2. **Economy vertical slice:** resources, production, storage, Manage window dashboard — the headless sim proven by tests.
3. **Spatial slice:** grid, placement, adjacency, inventory, City window with live bonus preview.
4. **Citizens:** pool, assignment, happiness, the Manage workforce panel.
5. **Tech + eras:** research DAG, the advancement gate, era-gated mechanics.
6. **Resilience:** the first GlobalSystem instance, proving the interface.
7. **Persistence hardening + offline:** autosave, migrations, backups, welcome-back.
8. **Engagement + polish:** achievements, goals/rating, overlays, animation, onboarding.

Each milestone fills seams that already exist. That is the whole purpose of this architecture: **today's structure is built so tomorrow's work is addition, not redesign.**
