# Development Roadmap — *Cozy Optimization City-Builder*

> From an empty repository to a polished **Version 1.0**, for a **solo developer using AI-assisted development (Claude Code)** on the fixed stack: React · TypeScript · Vite · Tailwind · Zustand · Motion · Tauri · Vitest. Single-player, no backend, local data.

**Companion documents:** [GDD.md](GDD.md) (design) · [TDD.md](TDD.md) (architecture) · [MVP.md](MVP.md) (validated scope).
**Last updated:** 2026-06-28

---

## How to read this roadmap

This is both a **build plan** and a **project-management guide**. Three rules shape the entire ordering, and understanding them explains every decision below:

1. **Vertical slices, not isolated systems.** Every milestone ends in a *playable build* and adds one major system *wired into the existing game* — never a component built in isolation to integrate "later." This keeps the game playable from the second milestone and surfaces integration problems immediately, when they're cheap.

2. **Build the seams now, defer the features** (TDD §88). The seven architectural seams — deterministic headless sim, layered versioned saves, event bus, modifier stack, content registry, spatial/clock services, and the lint boundaries that enforce them — are *cheap when laid early and ruinous to retrofit.* They go in first (M0–M1). Everything after is an *addition at the edges* (data, a component, a subscriber, a modifier), which is what lets a solo dev add big systems without rewrites.

3. **Differentiator first, then depth, then breadth, then polish-to-ship.** The game's central bet (placement matters) is validated before any depth is built (Phase 3 / Checkpoint A). Depth systems come next, dense UI comes only once depth justifies it, threats come only once the calm loop is proven, and balance/perf/migration come last.

**Effort sizing** uses T-shirt sizes for a solo dev with AI assistance: **S** ≈ a few days · **M** ≈ 1–2 weeks · **L** ≈ 2–4 weeks. These are *rough and calendar-relative* — a solo project's biggest variable is the developer's available hours, so treat sizes as *relative weight*, not commitments. The MVP (through Checkpoint A) is roughly the first third of the project; reaching v1.0 is plausibly 7–12 months part-time.

**Cross-references:** milestones that correspond to the MVP doc's slices are marked `(= MVP Mx)`. Decisions D1–D7 are from the TDD; P1–P4 from the MVP.

---

## Resolved roadmap parameters (feasibility review pass)

| # | Parameter | Decision | Effect on the plan |
|---|---|---|---|
| R1 | **Capacity** | **Part-time, ~15–20 h/wk.** | The 7–12 month envelope holds *for the lean v1.0 below*; expect the upper end. Sizes stand as written. |
| R2 | **v1.0 scope** | **Lean v1.0; the rest ships post-launch** (see table). | Phases 6–7 narrow to a defined floor. This is now the *plan of record*, not a fallback. |
| R3 | **Playtesters** | **Friends & family** (primary source). | Adequate for loop sanity checks (Checkpoint A); **insufficient for the cozy-audience threat validation (Checkpoint C)** — see the flagged risk there. |
| R4 | **Testing bar** | **Sim tested hard, UI smoke-only.** | Deterministic systems (economy, placement, save round-trip, migrations) get thorough unit tests; UI gets a few smoke/intent tests. Set up in M0. |
| R5 | **M4→M9 rework** | M4's unlock **triggers are data-driven**, so M9's tech tree reuses them as prerequisites instead of discarding them. | Removes the plan's only obvious throwaway work. |
| R6 | **AI-assist sizing** | Content/data milestones (M15, parts of M8/M16) sized **down**; design-feel milestones (M2, M14) treated as the real schedule risk regardless of size. | Don't let fast easy milestones breed false confidence about the hard ones. |
| R7 | **Determinism guard** | A **replay regression test lands in M1** (same seed + intents → identical state hash). | Non-determinism surfaces immediately, not months later in offline/challenges. |
| R8 | **Tauri timing** | Tauri init **deferred to M18**; code kept web-clean meanwhile. | No months of unused desktop config; web-first per P3. |

### Lean v1.0 scope (R2) — what ships at 1.0 vs. post-launch

| System | In v1.0 (lean) | Deferred to post-launch |
|---|---|---|
| **Eras** (M15) | ~3 eras, fully realized | Eras 4–6 + their mechanics |
| **Threats** (M14) | Peaceful baseline + 2 light threat types | Advanced threats, higher/opt-in difficulties, Damageable destruction |
| **Engagement** (M16) | Achievements (core) | Challenges, city rating, optimization contracts |
| **Spatial depth** (M12) | Districts + one overlay | Logistics/roads, nuisance, blueprint mode, extra overlays |
| **Anti-tedium** (M13) | Happiness | Workforce skill, deep automation |
| **Content** (M15) | Core building/resource set for ~3 eras | Wonders, decorations, luxury/special resources |
| **Platform** (M18) | Web build | Tauri desktop |

This keeps v1.0 a *tight, polished, complete-feeling* ~3-era game and converts the roadmap's "safe to cut" list into the **default post-launch backlog**. The full systems are still built to their seams; lean v1.0 ships *less content riding them*, not fewer seams.

---

## Phase & milestone overview

| Phase | Milestones | Outcome | Size |
|---|---|---|---|
| **1. Project Foundation** | M0 Toolchain · M1 Engine & Idle Spine | The seams + the smallest idle loop, playable | M + M |
| **2. Core Gameplay Systems** | M2 The Board · M3 Labor | The full core loop, playable | L + M |
| **3. City Building** | M4 Optimize & Expand · M5 Idle Identity · M6 MVP Polish | **v0.1 — the validated MVP** ▶ **Checkpoint A** | M + M + M |
| **4. Economy & Progression** | M7 Chains · M8 Stats Backbone · M9 Tech Tree · M10 Eras | Depth: the game gets *deeper*, not just bigger ▶ **Checkpoint B** | M·M·L·L |
| **5. Polish & Quality of Life** | M11 Manage Window · M12 Spatial Depth · M13 Anti-Tedium | The full three-window UI + scalable city | L·L·L |
| **6. Content Expansion** | M14 Resilience/Threats · M15 Content Breadth · M16 Engagement | The full game + rhythm + replayability ▶ **Checkpoint C** | L·L·M |
| **7. Release Preparation** | M17 Balance · M18 Hardening · M19 Release | **v1.0** ▶ **Checkpoint D** | L·L·M |

---

# Phase 1 — Project Foundation

*Goal: stand up the architecture's load-bearing seams and the smallest possible idle loop. Resist the urge to build features; the payoff of this phase is that everything afterward is additive.*

## M0 — Repository & Toolchain  *(size: M)*
- **Primary objective:** A builds-and-deploys skeleton with the architecture's guardrails enforced from line one.
- **Features to implement:** Vite + React + TS scaffold; Tailwind; Zustand; Motion; Vitest; ESLint/Prettier; the **boundary lint rules** (no React import in `engine/`/`systems/`; no `Date.now()`/`Math.random()` in the sim; no store mutation outside intents — TDD §12.5, D7); the folder structure (TDD §4); the **testing policy wired in (R4):** Vitest set up for thorough sim unit tests + a thin UI smoke harness; CI (typecheck + lint + test + build); a **one-command web deploy** so playtest distribution exists before there's anything to test. **Tauri init is deferred to M18 (R8)** — keep all code web-clean (no `window`-coupling) so desktop stays trivial to add.
- **Dependencies:** none.
- **Expected deliverables:** empty app boots in a browser; CI green; a deploy URL works; the test harness runs (one sim test + one UI smoke test); the boundary lint rules *demonstrably fail* on a planted violation.
- **Playtesting goals:** none (no game yet) — but confirm the deploy pipeline end-to-end, because every future playtest depends on it.
- **Exit criteria:** `build` produces a deployable web bundle; CI enforces typecheck/lint/test; the boundary lint actually rejects a violation (prove the guardrail, don't just configure it).
- **Risks/challenges:** over-investing in tooling; Tauri setup friction on Windows; the temptation to skip the lint boundaries — they are cheap now and, per the TDD, ruinous to add once code has crossed them.

## M1 — Engine Core & the Idle Spine  *(size: M)* `(= MVP M0)`
- **Primary objective:** The headless deterministic sim runs the smallest idle loop and persists it.
- **Features to implement:** 1 tick/sec fixed-`dt` engine (D1); layered state Meta▸World▸City▸Entity as **plain serializable data**; seeded RNG; event bus (synchronous, read-only subscribers — D7); modifier stack (trivial, one source); content registry (TS typed-data, D6); versioned save/load over an **IndexedDB adapter** (P3); **immutable state updates with structural sharing** (D2); manual tap-gather (Wood); buy one auto-producer (auto-placed, *no grid yet*); a stub offline replay.
- **Dependencies:** M0.
- **Expected deliverables:** playable build — tap → buy → passive income → survives reload.
- **Playtesting goals:** validate **A3** (the manual→automated hook lands in ~60s and feels good); confirm saves are reliable.
- **Exit criteria:** the full sim runs *headless* in a Vitest test (`given state + intents → next state`); a **determinism replay test passes (R7)** — the same seed + intent log produces an identical state hash twice; a save round-trips losslessly; tapping then buying yields passive Wood that persists.
- **Risks/challenges:** premature engine complexity; getting structural sharing + selector equality (D2) right *now* so the later perf claim holds — establish the pattern here, not at Checkpoint D.

> **M1 note — modifier stack "trivial, one source":** the modifier stack is fully implemented and unit-tested in M1, and every production rate already flows through it (`applyModifiers(base, [])`). It intentionally registers **no live modifier source yet** — the first real gameplay source is **forest adjacency in M2**, with staffing following in M2–M3. Adding a placeholder source in M1 would be speculative (CLAUDE.md: "no speculative abstraction"); the seam is proven by test, and features slot in later as new sources, not formula edits.

---

# Phase 2 — Core Gameplay Systems

*Goal: assemble the complete core loop. By the end of this phase the game is genuinely playable and the central bet is testable.*

## M2 — The Board: Grid, Placement & Adjacency  *(size: L)* `(= MVP M1)` — **THE DIFFERENTIATOR**
- **Primary objective:** Make placement meaningful — *where* you put a building changes what it does.
- **Features to implement:** square grid + **spatial service** (neighbor/radius/region queries — TDD §86); **seeded procedural map generator** (P2) producing terrain (forest cluster, rock node, water edge), with a **pinned seed for playtest builds**; inventory; drag-to-place with **live adjacency preview**; terrain adjacency (Lumber Camp + Forest, orthogonal) implemented **as a modifier source** (proving the stack); building-select panel; place/move/remove with **spatial-only undo** (D5).
- **Dependencies:** M1 (entities, registry, modifier stack, seeded RNG).
- **Expected deliverables:** playable build where Lumber Camp output visibly varies by where it's placed.
- **Playtesting goals:** **A1** (is placement *fun*?), **A4** (is buy→inventory→place understood?), **A7** (is adjacency tuned in the "matters but isn't solved" band?), **A9** (does the generator make good maps?).
- **Exit criteria:** adjacency *visibly and traceably* changes production through the modifier stack; the generator produces a valid, interesting map from a seed; spatial queries are cached and invalidated on placement (not recomputed every tick).
- **Risks/challenges:** **this is the central bet** — if placement isn't fun, *stop and iterate here* before building anything else; naive spatial-service recomputation tanking perf.

> **M2 note — built.** All exit criteria met: forest adjacency (+10%/tile, orthogonal) changes Lumber Camp output **through the modifier stack** (`type:'adjacency'` sources, no special-case math — see **D11**); the seeded generator (P2) produces deterministic terrain (forest clusters, rock nodes, water edge) with a pinned playtest seed; spatial queries are cached via a `(map, entities)` **identity memo** invalidated only on placement (**D10**); buy→inventory→place is live with click-to-arm placement preview + validity + live adjacency forecast; place/move/remove carry **spatial-only undo** (D5); and saves persist terrain, placements, and inventory (tolerant hydrate). The undo stack lives in `CityState` (deterministic, saved). Board is a fixed 8×8 for now — land expansion is M4.

## M3 — Labor: Citizens & Staffing  *(size: M)* `(= MVP M2)`
- **Primary objective:** Complete the full GDD loop by adding the *who-works-where* axis and the resource sink.
- **Features to implement:** aggregate citizen pool; assign/unassign **on the building**; **linehttps://www.youtube.com/watch?v=hu8F30DscL4ar-to-cap staffing** (P1); Food + Housing growth loop with **per-citizen food drain** (idle included); add Farm, House, Quarry, and the Stone resource.
- **Dependencies:** M2 (buildings to staff), M1 (economy).
- **Expected deliverables:** playable build with the *complete* loop: gather → buy → place → **staff** → produce → reinvest.
- **Playtesting goals:** **A5** (is assignment intuitive, not tedious?), **A6** (are 3 resources / 5 buildings interesting, not trivial?).
- **Exit criteria:** output scales linearly with staffing; population grows/declines on food+housing and is always *recoverable* (no death spiral); the idle-citizen prompt works; the loop completes end-to-end with no dev intervention.
- **Risks/challenges:** micromanagement creep even at small scale (Risk 5); food/population balance creating unrecoverable spirals — guarantee a housing-derived floor.

> **M3 note — built.** All exit criteria met. Output scales **linearly to the worker cap** (P1) via a `type:'staffing'` **modifier source** (D13) — `base × (workers/cap)`, composing across types with adjacency, no bespoke production math. The aggregate citizen pool is a stored `population` + a growth accumulator; `assigned`/`idle`/`housing`/`jobs` are all **derived**. Food drains per-citizen (idle included) and population grows toward housing capacity on a surplus, declining under famine/overcrowding — run as a tick step **after** production, so the live loop and offline replay share one path (food-while-away is free). Decline never crosses the **housing-derived floor** (D12); with tap-gather always available, recovery is always possible — **no unrecoverable death spiral** (verified across a 100k-tick famine + refeed). Added Farm, House, Quarry, Food, and Stone as **data**; the Quarry reuses the M2 terrain-adjacency seam for rock. The idle-citizen prompt shows only while idle citizens *and* open jobs both exist. The complete loop (gather → buy → place → **staff** → produce → **reinvest**) runs end-to-end with no dev intervention (`m3Loop.test.ts`). *Staffing changed the M2 producer contract (place → produce became place → staff → produce); M2 sim/persistence tests were updated to staff their camps.*

---

# Phase 3 — City Building

*Goal: turn the loop into a retention loop, make absence rewarding, and polish to the bar where a real playtest can answer the core question. This phase ends the MVP.*

## M4 — Optimize & Expand: Markets, Land, Unlocks  *(size: M)* `(= MVP M3)`
- **Primary objective:** The full retention loop — synergy, growth, and the "just one more" pull.
- **Features to implement:** Market (radius adjacency — the *second* spatial rule); land expansion (the space brake); milestone unlock cadence (Lumber Camp+House+Farm → Quarry @ 3 buildings → Market @ pop 8) with **data-driven unlock triggers (R5)** so M9's tech tree reuses them as prerequisites rather than discarding them; the HUD **"what should I do next?"** bottleneck hint.
- **Dependencies:** M3.
- **Expected deliverables:** playable build with buy-more → expand → rearrange → unlock.
- **Playtesting goals:** success **criteria 2** (voluntary rearranging) and **4** (just-one-more pull); **A2** (calm isn't boring).
- **Exit criteria:** two adjacency types live; expansion and unlocks function; the loop sustains an unprompted 15-minute session.
- **Risks/challenges:** a dominant strategy / solved layout emerging (Risk 3) — watch for it in playtest.

> **M4 note — built.** All engineering exit criteria met (the *playtest* criterion — an unprompted 15-min session — is a Checkpoint-A observation, not a code assertion). **Two adjacency systems coexist through one modifier stack:** terrain adjacency (D11, `type:'adjacency'`) and the **Market radius aura** (**D14**, `type:'market'`), the latter a `ServiceAura` component whose effect is a modifier source reusing the spatial service's `tilesInRadius` query — no bespoke spatial math — composing multiplicatively with staffing (`base × (1+adjacency%) × (1+market%) × (workers/cap)`). **Land expansion functions** (**D15**): origin-preserving board growth from the seeded RNG, integrating *for free* with persistence (tolerant loading absorbs larger dims, no migration — save version unchanged), the spatial cache (map-identity invalidation, D10), and spatial-undo (a purchase, not an undo op, D5). **Unlocks are entirely data-driven** (**D16**, R5): a generic `Requirement[]` on the def (Lumber Camp/House/Farm from the start → Quarry @ 3 buildings → Market @ pop 8), evaluated by one predicate with no per-content branching — the exact prerequisite primitive M9's tech tree extends (a `techUnlocked` kind) rather than replaces. The HUD **"what should I do next?" hint** (**D17**) is a pure derived bottleneck selector. The full loop (**Buy More → Expand → Rearrange → Unlock → Repeat**) runs end-to-end with no dev intervention (`m4Loop.test.ts`). Added as **data + new modifier/subscriber-style edges only** — no existing system was rewritten: Market/unlock gates are content, the aura + expansion + advisor are new sibling modules, and `entityProduction` gained one more source in its list. 188 tests green; typecheck, lint, and the production build clean.

## M5 — Idle Identity: Offline & Persistence Hardening  *(size: M)* `(= MVP M4)`
- **Primary objective:** Make the game rewarding to leave and return to, with bulletproof saves.
- **Features to implement:** offline catch-up (4h cap, full rate — P4, free via the deterministic sim); "welcome back" summary; autosave hardening (throttled + on close/background); one backup copy; absence-safety baseline.
- **Dependencies:** M1 (deterministic sim = offline is replay, not new math).
- **Expected deliverables:** leaving and returning feels like a gift; saves are robust.
- **Playtesting goals:** **A8** (does offline progression delight rather than confuse?).
- **Exit criteria:** offline replay is correct and capped; a corrupt save recovers from backup; autosave-on-close works within browser lifecycle constraints.
- **Risks/challenges:** browser lifecycle save reliability (`visibilitychange`/`beforeunload` quirks) — test on real tab-close, not just dev reload.

> **M5 note — built.** All engineering exit criteria met (the *playtest* criterion — A8, does offline delight? — is a Checkpoint-A observation, not a code assertion). Offline catch-up was already real from the M1 stub (replay the same `runTick`, capped at 4h/P4 — no separate math); M5 hardened it into **idle identity**. **Replay is now committed on load (D18):** `persistence/session.loadAndReplay` loads → caps → replays → re-saves stamped at `now`, so an absence is consumed exactly once — closing the close-and-reopen offline-farming exploit. The **welcome-back summary** was enriched from a bare resource delta into a reward: real time-away, net resources, population change, and the buildings that **crossed an unlock gate while away** (diffed via the M4 unlock evaluator, D16 — reused, not re-implemented), plus a cap notice. **Persistence resilience (D19):** a `deserialize` corruption gate (non-object slots recover from backup instead of silently loading fresh) and a validate-before-rotate guard in `saveGame` (a corrupt main is never rotated over a good backup), so a single bad write never loses a recoverable city. **Autosave now spans the browser lifecycle (D20):** `visibilitychange`/`pagehide`/`beforeunload` + periodic + debounced-change, all de-duplicated by `GameState` identity (D2) so a tab-close burst writes once. Added as **new sibling modules + edges only** — `session.ts` is new, `offline`/`save`/`autosave` gained guards, the sim was untouched. 205 tests green (+13: offline idempotency & cap, corruption recovery, backup preservation, unlock-while-away summary, autosave lifecycle); typecheck, lint, and the production build clean.

## M6 — MVP Polish & Validation (v0.1)  *(size: M)* `(= MVP M5)` ▶ **CHECKPOINT A**
- **Primary objective:** Meet the MVP's engineering + polish bar and run the real playtest that answers the core question.
- **Features to implement:** Motion juice (number/meter interpolation, placement feel, ambient city life); first-run teaching for the buy→place split; legibility — tap a building/resource to see *why* a number is what it is (a lite contribution breakdown drawn from the modifier stack).
- **Dependencies:** M2–M5.
- **Expected deliverables:** the polished **v0.1** build, distributed by URL to real testers.
- **Playtesting goals:** **all** MVP success criteria — above all #2 (rearrange) and #3 (the two layers feel like *one* game).
- **Exit criteria:** the MVP success criteria are met, **or** a clear iterate-vs-pivot decision is made. This is the project's first **go/no-go**.
- **Risks/challenges:** if criteria 2–3 fail, the thesis is in question — **loop back to M2–M4; do not proceed to Phase 4.**

> **M6 note — built.** All *engineering* exit criteria met; the *validation* verdict (real cozy-audience playtest) is a human step the code can't assert — see Checkpoint A below. Everything landed **additively over existing seams, sim untouched** (**D21**): **Legibility** — tap a resource or building to see *why* its number is what it is; both breakdowns are built from the *same* `entityProduction` + modifier stack production uses (`resourceBreakdown` for the net-rate-by-building-minus-consumption view; the building panel now shows the full adjacency + market + **staffing** chain, negatives in red), so the explanation can never drift from the applied rate — no duplicated math. **Motion** — `useAnimatedNumber` eases HUD numbers toward sim truth and always lands exactly on target (offline-catchup jumps snap), fill meters track amount/cap, board markers pop on placement and staffed buildings show a subtle "working" pulse; all presentation, `prefers-reduced-motion`-aware, never a source of truth (§7.3). **Onboarding** — a *stateless, derived* coach-mark (`onboardingStep` is a pure function of city state: gather→buy→place→staff→done) that needs no saved cursor, self-heals on undo, and vanishes once the first producer is placed & staffed. **Playtest instrument** — a read-only event-bus subscriber (D7) counts behaviors (rearrangements first — the criterion-2 signal) into an ephemeral store surfaced behind `?playtest`, plus [PLAYTEST.md](PLAYTEST.md) (a behavior-not-opinion protocol). Verified end-to-end in a real browser (onboarding advances & disappears, both breakdowns render, rearrange counted). 226 tests green; typecheck, lint, and the production build clean.

> ### ▶ Checkpoint A — assessment (engineering gate cleared; human validation pending)
> **What the code proves (done):** the full loop runs unaided; the differentiator (placement changes output) is live, legible, and now *explained* on tap; content is still data-driven and every M6 feature arrived as data/subscriber/derived-selector/presentation — **zero core edits** (the additivity audit passes). Determinism, the UI/sim boundary, and save/replay are intact (M5). **Debt to clear before Phase 4** (tracked in memory) — **now cleared:** the `boardCity` stub, food-net duplication, and the vitest cold-cache flake were resolved pre-M5; the remaining perf/robustness items were closed on branch `refactor/checkpoint-a-debt` — per-tick recompute (read-side `productionRates`/empty-tile memo on `(map,entities)` identity, the D10 pattern — a maxed-board hit is ~2000× cheaper than a recompute), the O(N²) market scan (now an O(1) Chebyshev coverage test + non-producer short-circuit), the square-board assumption (maxed/expansion checks now read both dimensions), and the M3 silent-unstaffing gap (removal and famine-decline now emit `workerAssignmentChanged`, needed for M8 stats). A **large-city stress test** (`systems/sim/stress.test.ts`) exercises the densest legal 16×16 board and asserts correctness + memo behaviour at scale. Still open and non-blocking: the motion bundle-size bump (~312 kB) — an M18 hardening item, not a Phase-4 blocker.
> **What only humans can answer (pending):** criteria 2–3 (voluntary rearranging; "one game" feel) and A2/A8 — these need the friends-and-family playtest run via the `?playtest` build and [PLAYTEST.md](PLAYTEST.md). **Recommendation: conditional GO** — the engineering thesis-substrate is validated and additive, so proceed to prepare Phase 4, **gated on** a real playtest showing voluntary rearrangement. If testers don't rearrange or the two layers read as bolted-together, that's an **ITERATE** back to M2–M4 (tune adjacency/expansion pull), not a code failure. No signal points to **PIVOT**.

> ### ▶ Checkpoint A — MVP Validation (mandatory)
> Before any depth is built: (1) **Decide go/no-go** on the core thesis from real playtest data. (2) **Refactor** any debt accumulated racing to playable. (3) **Confirm the seams held** — is content still data-driven, are new behaviors still additive? (4) **Rebalance** the first-pass tuning numbers against what players actually did. *Building depth on an unvalidated or debt-laden loop is the single biggest way a solo project dies.*
>
> *Tester note (R3):* friends-and-family feedback is fine for the loop-mechanics sanity check here, but be skeptical of "I liked it" politeness bias — weight *behavior* (did they voluntarily rearrange? did they return?) over stated approval. The genuinely target-audience validation matters most at Checkpoint C.

---

# Phase 4 — Economy & Progression

*Goal: make the game get **deeper, not just bigger** (Pillar 6). Each milestone here re-opens the optimization space rather than inflating numbers. Ordering note: the **stats backbone precedes eras**, because the era advancement gate, achievements, and rating are all queries over it.*

## M7 — Production Chains  *(size: M)*
- **Primary objective:** Add qualitative depth — refined resources and multi-input production.
- **Features to implement:** one or two chains (e.g. Wood→Planks via a Sawmill that wants to sit *next to* its extractor); a multi-input factory; the new resources as data.
- **Dependencies:** M3 (production), M2 (adjacency).
- **Expected deliverables:** playable build with a working chain you must physically lay out.
- **Playtesting goals:** does chain layout add the "re-optimize my city" fun, or does it add tedium (Risk 5) and illegibility (Risk 4)?
- **Exit criteria:** chains produce correctly; chain placement creates a genuine new spatial decision; all added purely as data + a recipe (no engine edits — first proof of the data test post-MVP).
- **Risks/challenges:** complexity spike; keeping multi-step flows legible.

> **M7 note — built.** All exit criteria met — with one disclosed exception: a single *additive* engine edit (recipe-input reference-validation, §12.7 below), which adds no game rule and completes generic substrate rather than encoding chain logic. The milestone's real thesis — *new gameplay from content, not engine edits* — holds. **The chain is a recipe on the existing Producer component (D23):** `ProducerComponent` gained an optional `inputs` beside its `outputs`, and the production system reads both generically — no new component, no chain branch, and the engine `simulate()` tick untouched. Two complete chains shipped as **data**: Wood →(Sawmill)→ **Planks**, and Planks + Stone →(Workshop, a multi-input factory)→ **Tools**, with a higher-tier **Town Hall** (a stronger ServiceAura, D14) bought with the refined goods to close the loop. Inputs and outputs flow through the *same* modifier stack, so the recipe ratio is invariant under adjacency/market/staffing (proven: a +10%-adjacency Sawmill draws +10% Wood and makes +10% Planks). **Starvation** is partial and ratio-preserving (a recipe short on an input runs at its bottleneck fraction; a multi-input factory missing *either* input halts and wastes nothing), measured against the running ledger so a Lumber Camp can feed a Sawmill the same tick — **deterministic, and identical live vs. offline** (same-seed hash test + a live-vs-`computeOffline` equality test). **The spatial decision is genuine, not faked:** the Sawmill/Workshop declare forest/rock adjacency (reusing D11), so they compete with Lumber Camps/Quarries for the scarce terrain tiles and cluster into two rival regions (timber vs. stone) — the "sawmill beside its extractor" pull *emerges* from shared terrain appetite, and the factory drawing from both is torn between them. **Self-gating via data:** the Sawmill opens on a building count, the Workshop can't open until Planks physically exist, the Town Hall until Tools do — all the D16 `Requirement` vocabulary, no new evaluator. **Legibility reuses M6:** `consumptionRates` folds recipe draws in beside the food drain (so the HUD/advisor net-rates reflect them for free), the resource breakdown now shows *consumers* as negative rows, and the selection panel gains a *Consumes* section + a producing/starved(which input)/unstaffed status — all derived from the same recipe the sim runs, so they can't drift. **The only engine touch** is symmetric completion of the registry's generic reference-validation to cover recipe inputs (§12.7) — not a game rule, closing a latent trap for future content, not enabling the milestone. Added as data + one recipe field + sibling reads: **no existing system was rewritten.** 271 tests green (+27: recipe execution, multi-input, starvation partial/full, modifier-ratio invariance, net-rate folding, status, the end-to-end chain acceptance run, determinism, offline replay, save round-trip + pre-M7 hydrate); typecheck, lint, Prettier, and the production build clean. *A reviewer can add a third chain with content alone — a new resource row, a new recipe (`inputs`/`outputs`) on a building def, and its unlock `Requirement` — touching zero engine or system code.*

## M8 — Statistics & Event Backbone  *(size: M)*
- **Primary objective:** Build the measurement layer everything downstream queries (GDD §71 — "build this first" within the depth phase).
- **Features to implement:** event-subscribing aggregator; **persisted aggregates + a transient ring buffer** (D3) — totals, peaks, per-era times, efficiency; query API for graphs, summaries, and condition checks.
- **Dependencies:** M1 (event bus) — it is a pure read-only subscriber (D7).
- **Expected deliverables:** the data layer (not yet heavily surfaced) feeding a basic end-of-session summary.
- **Playtesting goals:** none player-facing yet; validate that aggregates capture what eras/achievements will need.
- **Exit criteria:** aggregates persist and survive reload; the ring buffer is bounded and *not* saved; queries return correct values under test.
- **Risks/challenges:** choosing the aggregate set too narrowly (can't recompute later) — enumerate downstream consumers (eras, achievements, rating, challenges) before fixing the set.

> **M8 note — built.** All exit criteria met. **The stats backbone is D3 made concrete:** persisted rolled-up aggregates (`StatAggregates` — per-run in `CityState.stats`, lifetime in `MetaState.stats`) + a fixed-capacity **transient ring buffer** (recent per-tick samples for live graphs) that is **never saved**. No unbounded/event-sourced log (D3 overrides GDD §71's wording). **It is read-only over the sim (D7):** the aggregates are written by a single stats *tick step* that observes the tick's events and writes only the `stats` slices; no other system reads them, so a garbage aggregate injected mid-run leaves the simulation byte-identical (a regression test asserts exactly this). **Why a tick step, not only a bus subscriber:** offline replay threads real ticks but never publishes to the bus, and D3/§6.8 persist the aggregates *in state* — so a fold *inside the deterministic tick* makes live play, offline replay, and the determinism test accrue identically (proven: N live ticks and `computeOffline`(N) produce the same aggregate hash; same seed + intent log → identical stats twice). The **transient ring buffer** is the literal D7 subscriber — a read-only `state/statistics.ts` bus subscriber that samples one snapshot per `tick` heartbeat and stays bounded (oldest discarded), never touching game state. **The aggregate set was chosen deliberately against the enumerated consumers** (eras M10, achievements/rating/challenges M16, prestige, balance M17): per-resource produced/consumed/gathered totals; buildings bought/placed/moved(rearrangements)/removed; land expansions; births/deaths; workers assigned/unassigned; peak population and peak single-tick throughput; whole-tick count (rate/efficiency denominator + play duration); and a reserved `eraTicks` seam for per-era timing (populated once M10 lands — additive, no migration). **Query API** (`systems/stats/queries`) is the only sanctioned reader — totals/peaks/net/average-rate/efficiency/duration + a `sessionSummary` that derives *entirely* from an aggregate — so downstream systems ask questions instead of touching the shape. **Persistence is additive:** aggregates round-trip via the existing tolerant loader (a pre-M8 save defaults to zeroed stats; `CURRENT_SAVE_VERSION` unchanged, no migration). **Two additive events** were added to the vocabulary: `resourceConsumed` (recipe inputs + citizen food, the symmetric partner of `resourceProduced`) and a once-per-tick `tick` heartbeat (carrying the settled population). **One disclosed, additive engine edit:** `TickContext` gained a read-only `events` view — the dual of `emit`, letting an end-of-tick observer step read what earlier steps emitted (exactly TDD §7.1's "final tick step emits events for the stats backbone"). It adds no game rule and is generic substrate, mirroring M7's registry-validation edit. 320 tests green (+49: aggregate/peak/total correctness, ring-buffer bounds, query API + summary, offline parity, replay determinism, save round-trip + pre-M8 hydrate, the read-only-cannot-influence-sim regression, and the transient ring subscriber); typecheck, lint, and Prettier clean. *A reviewer can add a new tracked metric with a field + a reducer case + a query — no migration and no sim edit — and M10's era gate/M16's achievements become pure queries over this dataset.*

## M9 — Technology Tree  *(size: L)*
- **Primary objective:** A web of prioritization that unlocks *verbs and modifiers* — the progression spine that supersedes the MVP's milestone unlocks.
- **Features to implement:** Research Points; the tech DAG (data); unlock-nodes and modifier-nodes; a few keystone forks (genuine, mutually-exclusive — guard against GDD F4's "illusory choice"); a minimal tree UI.
- **Dependencies:** M7 (production yields RP), modifier stack, registry.
- **Expected deliverables:** playable build where research *reshapes* the economy.
- **Playtesting goals:** do players feel meaningful build-identity choices? Is the tree legible at a glance?
- **Exit criteria:** the prereq DAG is enforced; nodes apply effects purely as data + modifiers (no engine edits — the subscriber/data tests hold); forks meaningfully diverge.
- **Risks/challenges:** scope (a full tree is huge — ship a small branch set first and expand in M15); forks that look different but play the same.

> **M9 note — built.** All exit criteria met. **The tech tree is a data-driven DAG whose effects reshape the economy through existing seams (D25):** a node is a data row in `content/tech`, its prerequisites are a `Requirement[]` (the DAG edges are the new **`techUnlocked`** kind — exactly the D16/R5 extension the unlock system was built to accept, *reused not replaced*), its cost is RP, and its effect is either a **modifier node** (`type:'tech'` source in `systems/tech/techModifiers`, spread into `producerModifiers` — so "the engine asks *what modifiers exist*, not *which tech is unlocked*") or an **unlock node** (the inverse of a building's `techUnlocked` gate). **No engine game-logic and no per-tech branching** — the one generic infrastructure edit is teaching the content registry a `technologies` kind (validated like resources/buildings/terrain, plus a prerequisite-**DAG cycle check**), after which *a new technology is a pure data edit* (the exit criterion). **RP is a normal resource** produced by a **Research Lab** (a recipe consuming Tools + labour, reusing M7 production) and spent through the economy — research reuses `canAfford`/`spend`, needing no bespoke currency (the "flow, don't hoard" intent is a cap; the auto-spend queue is deferred). **The stored unlocked-node set lives in `CityState.research`** (per-run, prestige-resettable per §3.9/§6.8), which kept `meetsRequirement(req, city)` unchanged — the `techUnlocked` kind rippled nowhere. **The fork is genuine, not cosmetic:** **Mechanization** (+30% Planks & Tools → an industrial refining economy) ⟷ **Craftsmanship** (+25% Wood/Food/Stone → a raw-abundance economy) are mutually-exclusive `exclusiveGroup` siblings — balanced sidegrades that push production in *different directions* (GDD §65/§68, guarding F4's "illusory choice"), enforced in the one `researchTech` transaction. The tree also ships a **cross-branch synergy** node (`advanced_engineering` needs a prereq from *each* of Industry + Science → a web, not two lines, GDD §66) that unlocks the **Foundry** (a high-yield Tools factory — an unlock node that changes *how* you make Tools). **Determinism holds** because research is an ordinary intent applied inside the tick: live play, offline replay, and the R7 test drive the same `simulate()` step, and offline production reflects unlocked nodes identically (proven: N live == N offline ticks by hash, same seed+intent log → identical state twice). **Additive persistence:** `research` rides the tolerant loader (pre-M9 saves → nothing unlocked), `CURRENT_SAVE_VERSION` unchanged, no migration; the one rates-memo key was widened to include `research` so a mid-run unlock refreshes the HUD. Emits `TechUnlocked` (M8 stats now counts `techsResearched`; M10/M16 subscribe). A minimal tree UI (a togglable panel: branches as columns, per-node cost/effect/prereqs/status, forks flagged "pick one") surfaces it — clarity over polish. A queryable tech-depth API (`systems/tech/queries`) is the seam M10's advancement gate and M16's achievements read. **367 tests green (+47:** research transaction, prereq-DAG enforcement, fork exclusivity, modifier application + D4 composition, content validation + cycle detection, query correctness, pipeline research + `TechUnlocked` emission, determinism, save round-trip + pre-M9 hydrate, offline-parity, and the end-to-end economy reshape); typecheck, lint, Prettier clean. *A reviewer can add a new node — modifier or unlock, root or fork — with a single data row in `content/tech`, touching zero engine or system code; M10's era gate and tier reveals, and M16's achievements, are pure queries over this tree.*

## M10 — Eras & the Advancement Gate  *(size: L)* ▶ **CHECKPOINT B**
- **Primary objective:** The macro progression — each era introduces a *new lens* that re-opens optimization (Pillar 6, GDD §14).
- **Features to implement:** era state + the **advancement gate** (a query over the M8 stats); 2–3 eras wired to unlock their era-defining mechanics; the `EraAdvanced` event driving content/UI reveals.
- **Dependencies:** M8 (gate queries stats), M9 (tech), M7 (chains).
- **Expected deliverables:** playable build spanning multiple eras, each changing *how* you play.
- **Playtesting goals:** does advancing an era produce the "my whole layout is now suboptimal — fresh puzzle!" feeling (the main source of long-term hours)?
- **Exit criteria:** advancement gates on real conditions; each era introduces a *mechanic*, not just bigger numbers; new eras add as data + events.
- **Risks/challenges:** the gate feeling like a grind (GDD §55); eras that inflate rather than deepen.

> **M10 note — built.** All exit criteria met. **An era is a data row whose behaviour is written by other content (D26):** `content/eras` carries a name, an `order`, and an advancement gate; the run stores only `CityState.era.currentId`; and *what an era does* is entirely a consequence of buildings, technologies and modifier rules gating themselves on a new **`eraAtLeast` Requirement** — D16's vocabulary reused a third time after M9's `techUnlocked`. No branch anywhere names an era, and no system asks "which era is it?" in order to behave differently; they ask "are my requirements met?", exactly as before. **The advancement gate is queries over the M8 backbone, not progression logic:** GDD §55's *small required core + any N of M* — a one-time resource basket plus a choose-from menu whose every entry resolves through `systems/stats/queries` over the **per-run** aggregate. Core-plus-any-N keeps specialisation viable (review F4): an industrialist advances on output, a spatial optimiser on placements and rearrangements, and the shipped menus span ≥3 lanes with strictly more offered than required (asserted in `content/eras.test.ts`). Sourcing the gate from statistics buys two properties for free: it is **monotonic** (a famine can re-lock a *building's* buy button — D16's accepted cost — but can never take back an era, so the macro loop carries no anxiety) and **deterministic** (the aggregate is a pure fold of the event stream ⇒ same seed + intents ⇒ same era, live or replayed). **This narrows D24 deliberately** — the era gate is now the single sanctioned reader of the stats slices, and M8's regression test was tightened to the guarantee that still matters: statistics cannot steer production, population, RNG, or the clock. **Advancing is an intent** (`advanceEra`), applied inside the tick like `researchTech`, so the milestone is a deliberate, celebrated build rather than a threshold that trips silently — and a 4h absence never re-writes the ruleset under a returning player (asserted: offline replay never advances an era, and the gate is still open when they return). It emits **`EraAdvanced`**, which is a *notification, not a mechanism*: the transition is complete when state changes and every reveal is a derived `eraAtLeast` read, so the reveal banner is a read-only bus subscriber (D7) that could be deleted without affecting progression — the test of a well-placed event. **Three eras ship, each a new lens, not a multiplier:** *Settlement* (extract, staff, place) → *Village*, which reveals the **refining tier** and puts refiners in competition with extractors for the same scarce terrain → *Town*, which reveals **research** (the whole M9 tree, via one era gate on each root node) and switches on **zoning (D27)** — signed, two-sided building-to-building adjacency where industry is penalised beside housing and rewarded beside its supplier. Zoning is the milestone's headline feeling made mechanical: the rules are inert for two eras and then, on one advance, re-score *every* industrial tile at once, with nothing moved, removed, or taken away. `m10Eras.test.ts` pins exactly that — a Sawmill wedged between two Houses produces measurably less the instant the Town is chartered though `entities` is reference-identical, and moving it recovers the loss in full: **a new optimisation problem, not a tax.** Added as data + one new modifier source + sibling reads; the engine tick was untouched. Two disclosed generic edits: the registry learned an `eras` kind (validated for ladder *shape* — one entrance, total ordering, satisfiable any-N-of-M — since those are the data bugs that would softlock a run), and the `SpatialIndex` occupancy map now stores the entity rather than its id so a neighbour's def is an O(1) read. One correctness fix disclosed as **D28**: `buyBuilding` now enforces `requires` in the *transaction* — from M4 to M9 unlock gates were enforced only by the UI hiding the button, which was harmless for soft milestone cadences but would have made era gates decoration. 443 tests green (+73: the gate against genuinely-played statistics, condition monotonicity, `EraAdvanced` emission, era-driven reveals for buildings *and* the tech tree, the zoning source + its era gate, board re-scoring and recovery, registry ladder-shape validation, content-design assertions, save round-trip + pre-M10 hydrate + unresolvable-era fallback, offline non-advancement, determinism, `eraTicks` attribution, and the era UI smoke/intent tests); typecheck, lint, Prettier, and the production build clean. *A reviewer can add a fourth era with a data row in `content/eras` plus `eraAtLeast` gates on the content it should reveal — touching zero engine or system code.*

> ### ▶ Checkpoint B — Mid-Project Architecture & Balance Review
> The depth systems are the moment the seams are truly stress-tested. (1) **Audit extensibility:** are M7–M10 genuinely additive, or did something force a core edit? Fix the seam now. (2) **Perf check:** a mid-size city with chains + tech — is the tick still cheap, are selectors still granular? (3) **Rebalance** the multi-era curve. (4) **Re-scope** the remaining phases against real velocity. This is the natural point to cut content if the project is running long.

> ### ▶ Checkpoint B — assessment (2026-07-28)
>
> **1. Extensibility audit — the seams held; four engine touches in four milestones, all substrate.** Every Phase-4 *feature* arrived as data, a modifier source, a subscriber, or a query. The complete list of edits below the `systems/` line across M7–M10: M7 completed the registry's recipe-input reference check; M8 added a read-only `ctx.events` view to `TickContext`; M9 taught the registry a `technologies` kind (+ DAG cycle check); M10 taught it an `eras` kind (+ ladder-shape validation) and made the `SpatialIndex` occupancy map store the entity rather than its id. None encodes a game rule; each generalises substrate that was already there. **The five modifier sources** (terrain adjacency, market aura, zoning, staffing, tech) now feeding `producerModifiers` are the clearest evidence: five different ways to change a number, and the production formula has not been edited since M2.
> **Three weaknesses were found and fixed in M10 rather than deferred.** (a) *Unlock gates were UI-only* — `buyBuilding` never checked `requires`, so the gate was cosmetic to any dispatched intent; now enforced in the transaction (**D28**). (b) *`meetsRequirement` was half content-blind* — `eraAtLeast` compares era **order**, which is content, so the evaluator gained a `registry` parameter rather than denormalising order into saved state. (c) *Adding a `CityState` field broke a dozen test fixtures and one UI literal* — not a signal about the state tree but a missing seam; a `makeCity` test factory and a spread in `GameScreen`'s `boardCity` mean the next additive slice is a one-line edit.
> **One residual watch-item:** the `Requirement` union is now the gate vocabulary for buildings, technologies, era advancement, *and* individual modifier rules. That reuse is the reason four milestones cost no new gate systems, but it also means every new kind ripples into one `switch` plus its describe/validate partners. It is still the right trade — flag it if a kind ever needs owner-specific semantics.
>
> **2. Performance — the tick costs ~0.24% of its budget on a maxed board.** Measured on a representative Phase-4 city (mixed extractors, both refining tiers, research, auras, housing; Town era; two technologies researched; zoning live on every industrial tile), all five modifier sources engaged:
>
> | board | buildings | full tick | HUD + advisor + era-panel reads |
> |---|---|---|---|
> | 8×8 | 64 | 0.50 ms | 0.016 ms |
> | 12×12 | 144 | 1.00 ms | 0.022 ms |
> | 16×16 (max) | 256 | 2.36 ms | 0.029 ms |
>
> Against a 1000 ms budget (1 tick/sec, D1), the worst legal board uses **0.24%** — a ~400× margin. The tick is linear in entities; the per-tick cost is `resolveProduction`, which is correctly *not* memoised (it reads the live ledger for starvation). Everything on the read side is: the derived reads that run on *every* store update stay flat at ~0.03 ms because the `(map, entities, research, era)` identity memo holds across a production tick. Selector granularity is intact — the new era selectors are primitives (`selectEraName`, `selectCanAdvanceEra`) with only the panel's view model going through the object memo, and that panel is mounted only when open. `checkpointB.test.ts` pins all of this, including the failure mode that matters most for M10: **an era advance must invalidate the memo**, or the board would silently ignore its own new rules. **No optimisation was warranted** — profiling shows no bottleneck worth trading legibility for.
>
> **3. Balance — pacing is plausible but unvalidated; two risks flagged.** The gates are sized against the §31 Q4 target (~2–3 h/era) and are deliberately *choosable* (any 2 of 5–6), so a specialist route is always open. Two things need real play to settle, and both are tuning-only fixes: (a) **the Village gate may open too early** — a well-run settlement can satisfy two conditions inside ~15 minutes, which is brisk against the target but arguably correct for the *first* transition (GDD wants the Settlement to be the fastest era); (b) **zoning's blast radius is the real unknown** — −15%/adjacent House is sized so a badly-zoned Workshop loses roughly what one good terrain tile earns, but whether that reads as "interesting new puzzle" or "my city got worse" is precisely the question only a playtest answers. The mitigation is already structural: nothing is destroyed, the penalty is fully recoverable by moving one building, and the M10 acceptance test pins that recovery. **Recommendation: hold the numbers until Checkpoint C playtest data exists, then tune in M17** rather than guessing now. A concrete instrument already exists — `eraTicks` now records real time-per-era, so the pacing target becomes measurable rather than felt.
>
> **4. Roadmap — on plan; three specific recommendations.** Phase 4 delivered four milestones with the seams intact and no rework, so velocity supports the lean v1.0 (R2) as written. Recommendations: **(i) keep unchanged** — the modifier stack, the Requirement vocabulary, the stats backbone, and the era ladder are all paying for themselves and should absorb M13's happiness (a modifier source) and M14's threats (a modifier source + a GlobalSystem) without redesign. **(ii) simplify M12** — districts/logistics/nuisance overlaps M10's zoning, which already delivers "placement has regional structure"; recommend M12 ships *districts + one overlay* (per the lean scope) and drops standalone nuisance, since zoning covers it, and treats logistics as the milestone's single new mechanic. **(iii) defer** — tech-tree breadth and eras 4–6 remain the right first cuts (both are pure data, so they can land post-1.0 with no engineering). **Architectural risk to watch for M14:** the `GlobalSystem` interface is still the one seam in the TDD that has never had a concrete instance; M10 did not exercise it, so M14 will be its first real test. That is by design, but it means M14 carries more architectural risk than its size suggests — recommend building the threat framework's *interface* against two threats from day one, so a single implementation doesn't quietly define the seam.

---

# Phase 5 — Polish & Quality of Life

*Goal: realize the full UI (the dense Manage window is finally justified by economic depth), deepen the spatial puzzle, and add the anti-tedium tooling that lets a city scale without becoming a chore.*

## M11 — The Manage Window & Legibility Suite  *(size: L)*
- **Primary objective:** Build the deferred dense dashboard — now worthwhile because the economy is deep.
- **Features to implement:** the full resource ledger (rates, time-to-full/empty); contribution-breakdown popovers; the workforce panel; sort-by-bottleneck / "issues only" filter; stats graphs (from M8's ring buffer); cross-window jump-to-building.
- **Dependencies:** M8 (stats), M3 (workforce), M7 (chains make the dashboard meaningful).
- **Expected deliverables:** the **full three-window UI** (Build / Manage / City) realized.
- **Playtesting goals:** does the densest screen stay *legible* (Risk 4)? Is progressive disclosure doing its job?
- **Exit criteria:** any number is traceable to its cause; the window passes the GDD's minimalism scorecard (clean default, depth on demand).
- **Risks/challenges:** this is the highest-risk-for-minimalism screen (GDD §18) — if it feels like a spreadsheet you *must* parse, simplify.

> **M11 note — built.** All *engineering* exit criteria met; the minimalism verdict ("does the densest screen stay legible?") is a playtest observation the code can't assert — see the note below. **The full three-window UI is real (D29):** what had been one ~700-line scrolling column since M2 is now GDD §16's *one persistent frame, three swappable canvases* — an always-mounted HUD (curated resources, citizens, era, and the M4 advisor line as the §Gap-6 "what should I do?" affordance) over a Build / Manage / City switcher, with `uiStore.activeWindow` as the navigation model (view state, not routing — §9.2). The split is what made the dense window *possible*: because the frame carries global state, each canvas shows only its own job, and Build (buy · research) and City (place · move · expand) got **simpler**, not denser. **M11 added no game state, no engine edit, no new intent, and no second economy.** Every number on the dashboard is a derivation of a read that already existed — net rates from `netProductionRates`, per-building output/efficiency from `entityProduction`, running/starved/unstaffed from `productionStatus`, allocation from the citizens system — so **traceability is structural rather than a feature**: the ledger row, the HUD chip, the breakdown, and the sim all read one number, and a UI test asserts exactly that (whatever rate the ledger advertises, the breakdown must account for *that* figure — which is how the Lumber Camp's forest tile shows up as 1.1/s, not its rated 1.0). Two genuinely new pure modules hold what didn't exist: **`systems/economy/storage`** (time-to-full/empty as a function of `(amount, cap, netRate)` and nothing else, so a forecast can never disagree with the rate it forecasts — with a float dead-band so a balanced economy reads "steady", not "~317h") and **`systems/advisor/bottleneck`** (issue classification + ranking), placed beside `nextHint` because naming the binding constraint at *list* granularity is D17's job at a different scale. **Progressive disclosure is the load-bearing design, not a coat of paint:** the window opens as *rates and problems* — a ledger row is four numbers, the building list is filtered to what's wrong, the graphs are collapsed — and depth is always exactly one tap (tap a resource → its contribution breakdown expands in place; tap a building → the City board with it selected, flashing, and its full modifier chain on show). "Issues" are deliberately narrow — deficit, about-to-overflow, starved, unstaffed, idle labour with open jobs — so *understaffed* is a ranking class but never an alarm; bottleneck order is starved → unstaffed → understaffed → healthy, tie-broken by **how much output the problem is actually costing**, measured by running the same `entityProduction` over a fully-staffed copy (the placement preview's technique) rather than a bespoke `×workers/cap`. A narrow issue definition has one sharp edge, found in implementation and fixed rather than shipped: staffing an unstaffed building *resolves* its issue, which under a live filter would delete the row — and the `+` being clicked — before its second slot could be filled. Rows shown under the filter are therefore **pinned for the duration of the question** (dropped when the filter or sort changes, or on leaving the canvas, which the unmounting inactive windows give for free), so the filter stays a to-do list without yanking controls out from under the player. **The windows are stitched, not siloed** (GDD Gap 1): a Manage row, a contribution row, or a HUD chip all jump through *one* action that reuses existing entity identity and the existing selection — no duplicated location state — and the switcher's attention badges count **the same arrays their window renders** (`countIssues` takes the derived rows, not a city), so a badge can never advertise a problem the window won't show. **Graphs consume M8's ring buffer and nothing else:** `StatSample` was deliberately *not* widened to per-resource series, because that is a change to the statistics backbone (D3), not a dashboard feature — the graph window simply *is* the ring's bound. Unlike the HUD's rate arrows these reads are intentionally un-memoised on `(map, entities)` (starvation and staffing status read the live ledger, which changes every tick), so they were **measured** instead of assumed: on a maxed 16×16 board the whole dashboard derives in **1.8 ms** and the badge in **2.0 ms** against a 1000 ms tick budget — and `m11Manage.test.ts` pins that ceiling alongside the guarantee that matters most, that deriving the entire dashboard leaves the simulation byte-identical (a tick preceded by a full dashboard read produces the same state as one without it). Added as derived reads + view state + dumb components: **no system was rewritten and the sim was untouched.** 515 tests green (+65: storage forecasting and its edge cases, issue/ranking semantics, trend series against the real ring, duration formatting across every unit boundary, the M11 acceptance + perf suite, and the Manage window's smoke/intent coverage — clean default, traceability, filter, sort, row pinning, ±workers via intents, both jump paths, and selector referential stability); typecheck, lint, Prettier, and the production build clean. *Two existing UI suites were updated, not weakened: buying moved to Build and research with it, so those tests now navigate — which incidentally makes the restart suite an end-to-end check that state follows the player across canvases.*

## M12 — Spatial Depth: Districts, Logistics & Overlays  *(size: L)*
- **Primary objective:** Deepen the board with regional optimization and the overlay analytics that keep it legible.
- **Features to implement:** districts (region membership via the spatial service); roads/logistics connectivity; nuisance/pollution; overlay heatmaps (adjacency / logistics / happiness); blueprint/planning mode.
- **Dependencies:** M2 (spatial service), M11 (overlay UI hooks).
- **Expected deliverables:** a substantially richer spatial puzzle.
- **Playtesting goals:** depth vs. clutter — do overlays keep richer space legible (Risk 4)?
- **Exit criteria:** logistics connectivity affects production; overlays render correctly and are the *default-off* way richness is surfaced.
- **Risks/challenges:** connectivity-graph perf and complexity; clutter creep.

## M13 — Anti-Tedium: Happiness, Workforce Skill & Automation  *(size: L)*
- **Primary objective:** Add the slow-moving strategic levers *and* the tools that shed micromanagement as the city grows.
- **Features to implement:** happiness (mild, banded, growth-gating — the GDD F3 rework, *not* a global multiplier); workforce skill (specialization + experience, **attached to workers so relocation never loses skill** — F1); automation & bulk tools (auto-staff, district copy/stamp) gated as *progression rewards* (Risk 5).
- **Dependencies:** M3 (citizens), M10 (eras gate these mechanics).
- **Expected deliverables:** large cities stay manageable; population gains real depth.
- **Playtesting goals:** does automation *shed* micromanagement exactly as the city scales (Risk 5)? Is happiness legible and not a balance landmine (F3)?
- **Exit criteria:** skill survives relocation (verified); automation measurably reduces clicks at scale; happiness's effect is traceable and bounded.
- **Risks/challenges:** happiness balance; over-automation quietly removing player agency.

---

# Phase 6 — Content Expansion

*Goal: add the tension-and-release rhythm, fill out a full-length playthrough's content, and layer in long-term engagement. Threats come **after** the calm loop is proven, by design.*

## M14 — Resilience: The Threat System ("Weather, Not War")  *(size: L)* ▶ **CHECKPOINT C**
- **Primary objective:** Add the rhythm of telegraphed, recoverable, absence-safe challenge — and validate it doesn't break the calm.
- **Features to implement:** the threat framework as the **first concrete GlobalSystem** (onTick / subscribes / pushesModifiers / emits); 2–3 threats as data + modifiers; the Damageable component (for opt-in higher difficulty); a **peaceful/relaxed difficulty shipped from day one** of this milestone.
- **Dependencies:** the GlobalSystem interface, modifier stack, clock, spatial service (all already built as seams).
- **Expected deliverables:** occasional threats that test the city using systems the player already built.
- **Playtesting goals:** **Risk 2b** — does it add excitement *without* breaking calm? **Test with cozy-audience players specifically**, and treat any "I felt punished / ambushed / anxious" as a **P0 bug**, not a tuning note.
- **Exit criteria:** every threat passes the Charter (telegraphed, recoverable, absence-safe, solvable with built systems); peaceful mode genuinely has no scary threats; absence-safety verified across offline catch-up.
- **Risks/challenges:** **the design knife-edge** — too weak (boring, Risk 2) vs. too punishing (chases off the *primary* audience, Risk 2b). Budget heavy, targeted playtesting here.

> ### ▶ Checkpoint C — "Is it still cozy?" Review
> Threats are the most likely thing to betray the core fantasy. Run a dedicated **primary-audience (Cozy Optimizer) playtest** focused on *feel*: is the baseline still calm, are crises a satisfying punctuation or a stressor? Re-confirm peaceful mode is a true floor. If the cozy audience reports anxiety, fix or dial back before adding more content.
>
> **⚠ Feasibility risk (R3): friends & family cannot validate this.** This checkpoint requires *cozy-audience* testers, and the chosen tester source is biased and largely non-target. Two mitigations, in order of preference: (a) for this gate specifically, recruit a handful of genuine cozy/idle players from genre communities (itch.io, relevant Discords/subreddits) — even 3–5 is far better than zero; or (b) lean on lightweight telemetry (session length, where players quit after a threat) by pulling a minimal analytics hook forward from M18. **Do not treat friends-and-family approval as having cleared this gate** — it's the plan's biggest validation blind spot, and threats are precisely where the primary audience is won or lost (Risk 2b).

## M15 — Content Breadth: Buildings, Resources, Eras, Wonders  *(size: L)*
- **Primary objective:** Fill out the content for a full, complete-length playthrough.
- **Features to implement:** the remaining eras + their mechanics; the full building catalog; luxury/special resources; wonders; decorations.
- **Dependencies:** all systems — this milestone is the ultimate test that content rides the seams as *data*.
- **Expected deliverables:** a complete-length playthrough from Primitive Settlement to the end-game.
- **Playtesting goals:** pacing across a *full* game (does it stay fresh — GDD §58?); does depth-not-inflation hold across the whole curve?
- **Exit criteria:** a full playthrough is completable; **content was added as data only**, with zero engine edits (the definitive extensibility proof).
- **Risks/challenges:** balance across the whole curve; content is the long tail — timebox and use AI assistance heavily for data authoring.

## M16 — Engagement Layer: Achievements, Goals, Rating & Challenges  *(size: M)*
- **Primary objective:** Long-term engagement and replayability — "pull, not pressure" (GDD §70).
- **Features to implement:** achievements (pure subscribers over stats); optimization goals + city rating; challenge run-modifiers (seeded, reproducible); prestige-readiness hooks (reserved slots wired, *not* the prestige feature itself).
- **Dependencies:** M8 (stats — all of these are queries over it).
- **Expected deliverables:** meta-goals and replay variety.
- **Playtesting goals:** do goals motivate without nagging? Is there real replay appeal?
- **Exit criteria:** every item is a pure query/subscriber (no core edits); challenges reproduce exactly from a seed (validates determinism end-to-end).
- **Risks/challenges:** dark-pattern drift (hold the line on pull-not-pressure); achievement bloat.

---

# Phase 7 — Release Preparation

*Goal: take a feature-complete game to a shippable, robust, well-balanced v1.0. No new systems — only tuning, hardening, and shipping.*

## M17 — Balance, Pacing & Economy Tuning Pass  *(size: L)*
- **Primary objective:** Tune the *whole game* against the GDD's pacing targets.
- **Features to implement:** tuning data only (rates, costs, curves); difficulty options; pacing to targets; resolving any dominant strategies (Risk 3).
- **Dependencies:** M15 (all content present).
- **Expected deliverables:** a balanced full game across all eras and difficulties.
- **Playtesting goals:** full-playthrough balance; confirm the **binding constraint actually shifts** over time (the anti-solved-script doctrine).
- **Exit criteria:** no dominant strategy survives testing; pacing hits the GDD targets; the difficulty range works from peaceful to challenging.
- **Risks/challenges:** balance is iterative and never truly "done" — **timebox it** and lean on the M8 stats + seeded challenge runs to measure objectively rather than by feel alone.

## M18 — Performance, Save Migration & Platform Hardening  *(size: L)*
- **Primary objective:** Production-grade robustness.
- **Features to implement:** performance pass (large-city stress test; audit selector granularity and structural sharing — D2); the **save migration chain + fixture saves** (load saves from earlier versions); rolling backups; the **Tauri desktop build** (built now, for release); accessibility + responsive pass; error handling and lightweight diagnostics.
- **Dependencies:** everything.
- **Expected deliverables:** a performant, migratable game shipping on **web + desktop**.
- **Playtesting goals:** performance on low-end hardware; save compatibility across versions.
- **Exit criteria:** the large-city FPS target is met; old saves migrate cleanly (regression-tested with fixtures); the desktop build packages and runs.
- **Risks/challenges:** late performance surprises (mitigated by the early structural-sharing discipline); Tauri per-OS packaging friction — the reason it's a dedicated late milestone, not a M0 afterthought.

## M19 — Release: v1.0  *(size: M)* ▶ **CHECKPOINT D**
- **Primary objective:** Ship.
- **Features to implement:** onboarding/tutorial polish; settings; web + desktop deploy; store/itch.io page; marketing assets (screenshots, trailer); final QA sweep; credits.
- **Dependencies:** M17, M18.
- **Expected deliverables:** the public **v1.0** release.
- **Playtesting goals:** a final **blind playtest** — brand-new players, zero guidance.
- **Exit criteria:** blind testers complete onboarding and reach mid-game unaided; no open P0/P1 bugs; the release checklist is complete.
- **Risks/challenges:** finish-line scope creep ("just one more feature") — **Checkpoint D is a hard feature freeze.**

> ### ▶ Checkpoint D — Pre-Release Freeze
> Feature freeze. Only bug-fixes and balance hotfixes from here. Final review: legal/licensing for assets, save-format frozen and documented, rollback plan for a bad release, and a post-launch triage plan.

---

# Critical Path, Cut List & Foundations

## The critical path
The non-negotiable spine that every other milestone depends on:

```
M0 Toolchain ─► M1 Engine/Idle Spine ─► M2 The Board (placement) ─► M3 Labor ─► M4 Optimize/Expand ─► M6 Validation
   (seams)         (the sim + saves)        ★ THE BET ★              (loop)      (retention loop)     (go/no-go)
```

Everything after M6 hangs off a *validated* loop. The single most critical node is **M2** — if placement isn't fun, no amount of depth, content, or polish saves the project, so it's deliberately reached early and gated by Checkpoint A. Within the path, **M1's seams** are critical because they're the foundation every later system plugs into; a defect here (e.g. a non-deterministic sim) propagates to offline, tests, and challenges.

## Features that can safely be postponed if you fall behind
**With lean v1.0 (R2) as the plan of record, most of these are already the post-launch backlog** — see the lean-v1.0 scope table above. The list below is the *further* cut order if you fall behind even the lean target. Ordered from most to least expendable:
- **Wonders, decorations, and the last era or two** (M15) — content is the long tail; ship fewer and add post-1.0.
- **Challenges and the rating system** (M16) — replayability extras; achievements alone cover engagement.
- **Districts / logistics / blueprint mode** (M12) — spatial *depth* atop a spatial layer that already works; ship one overlay and the rest later.
- **Workforce skill and deep automation** (M13) — keep happiness (it gates growth), defer skill/automation if the city isn't yet big enough to need them.
- **Advanced threats & higher difficulties** (M14) — keep the framework + peaceful baseline; defer the scarier content. (See the nuance under "never postpone.")
- **The Tauri desktop build** (M18) — web-first ships fine alone; desktop is an additive distribution channel.
- **Tech-tree breadth** — ship a small branch set (M9) and expand later.

## Features that must NEVER be postponed (foundational)
These are ruinous to retrofit — the TDD's whole "build the seams now" thesis. Cutting any of these to "save time early" costs far more time later:
- **The deterministic, headless sim + 1/sec fixed-`dt` tick** (M1, D1) — offline, tests, and challenges all depend on it.
- **Layered, versioned saves with reserved slots** (M1, D-layered) — save-format rigidity forces rewrites; versioning from day one is nearly free.
- **The event bus + modifier stack + content registry + spatial/clock services** (M1, M2) — the four mechanisms that make every later feature additive.
- **The boundary lint rules** (M0) — the only thing that *keeps* the architecture intact under solo-dev deadline pressure.
- **The placement/adjacency differentiator** (M2) — it *is* the game; a version without it is a different, weaker product.
- **Reliable save/load and a basic backup** (M1/M5) — you cannot playtest retention, or keep testers, without it.

## Recommended review/refactor/rebalance checkpoints
Four mandatory stops, each placed where risk concentrates:
- **Checkpoint A — after M6 (MVP):** go/no-go on the thesis; refactor debt; rebalance first-pass numbers. *The most important checkpoint — don't build depth on an unvalidated loop.*
- **Checkpoint B — after M10 (depth):** extensibility audit (did anything force a core edit?); mid-size perf check; multi-era rebalance; re-scope remaining phases against real velocity.
- **Checkpoint C — after M14 (threats):** dedicated cozy-audience "is it still calm?" playtest; the highest-risk *design* moment.
- **Checkpoint D — before M19 (release):** feature freeze; final QA, legal, and launch-readiness review.

---

## Why this order — the reasoning in one place

- **Seams before features (M0–M1):** the architecture's value is that features become additive; that only pays off if the seams exist *first*. Laying them costs days; retrofitting them costs the project.
- **Differentiator before depth (M2 before everything):** the riskiest assumption is tested earliest and cheapest. A solo dev cannot afford to discover at month six that the core isn't fun.
- **Full loop before retention before polish (M3→M4→M5→M6):** each is a vertical slice that leaves the game playable and shippable-as-a-prototype, so you always have something to test and morale stays high.
- **Stats before the things that query stats (M8 before M10/M16):** eras, achievements, and rating are all queries over the stat backbone; building it first makes them additions, not retrofits.
- **Dense UI after depth justifies it (M11 after M7–M10):** the Manage window is the GDD's highest minimalism risk; building it before the economy is deep would mean designing a dashboard for data that doesn't exist yet.
- **Threats after the calm loop is proven (M14, post-MVP):** the "weather, not war" rhythm only makes sense layered on a calm baseline that players already enjoy — and it's the most likely feature to betray the core audience, so it's gated by its own checkpoint.
- **Balance, perf, and migration last (M17–M18):** these need the *whole* game present to do meaningfully, and doing them early would mean redoing them as content lands.

This roadmap is intentionally **front-light and back-loaded with content**: a small, sharp, validated core reached fast, then breadth and depth poured onto a foundation proven not to need rework. That shape is what makes an ambitious two-systems-in-one game tractable for a solo developer with AI assistance.
