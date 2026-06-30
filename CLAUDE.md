# CLAUDE.md

Development guide for this project. Read this before writing code. It encodes the **binding rules** that keep the codebase consistent, maintainable, and scalable. It does **not** restate the design or architecture docs — go to those for the *what* and *why*:

- [docs/GDD.md](docs/GDD.md) — game design (what the game is)
- [docs/TDD.md](docs/TDD.md) — architecture (how it's built); decisions **D1–D7**
- [docs/MVP.md](docs/MVP.md) — first validated scope; parameters **P1–P4**
- [docs/ROADMAP.md](docs/ROADMAP.md) — build order; parameters **R1–R8** and the lean-v1.0 scope table

When this file conflicts with those, **this file wins for engineering rules**; the GDD wins for design; the TDD wins for architecture detail.

---

## Project overview

A single-player, offline, **cozy optimization city-builder** — an idle economy welded to a spatial board where *placement changes your numbers*. Built with React · TypeScript · Vite · Tailwind · Zustand · Motion · Tauri · Vitest. **Web-first** (Tauri desktop deferred to late roadmap). The whole game is a **headless, deterministic simulation** with React as a reactive view over it.

**Environment:** Windows, PowerShell primary. Not yet a git repo — `git init` when starting M0.

---

## Engineering philosophy

1. **The simulation is headless and deterministic.** Game truth lives in plain TypeScript that never imports React, never reads wall-clock time, never uses unseeded randomness. React renders state and dispatches intents; it owns no truth. *This is the backbone — protect it above all else.*
2. **Additive by construction.** New features arrive as **data, components, subscribers, or modifiers at the edges** — never by editing systems already in place. Before building a feature, confirm it passes the three tests in "Implementing new features."
3. **Build the seams now, defer the features.** The architectural seams are cheap early and ruinous to retrofit; speculative *features* are not. Don't add abstraction without a named consumer.
4. **Remove complexity, don't add it.** When two designs work, pick the simpler. Prefer deleting a system over adding a flag. If a task seems to need a big new abstraction, stop and ask.
5. **Legibility is a requirement, not a nice-to-have.** Every computed number must be traceable to its causes (this is both a game pillar and a debugging tool).

---

## The hard rules (non-negotiable)

These are enforced by lint where possible; treat a violation as a bug.

- **`engine/` and `systems/` never import React, the DOM, or anything in `ui/`/`app/`.** Dependencies point downward only (UI → state → systems → engine → state-data).
- **No `Date.now()`, `Math.random()`, or `new Date()` inside the sim.** Time is passed into the tick; randomness comes from the seeded RNG. (D1, D2)
- **State is plain serializable data** — no class instances, no functions, no `Map`/`Set` in saved state unless serialized. Behavior lives in systems, not in state objects.
- **The UI never mutates `gameStore` directly.** All writes go through **intents**. The only mutators of game state are the tick engine and intent appliers.
- **Reference content by string ID, never by hardcoded branch.** No `if (building.id === 'sawmill')`. Logic reads what the definition *says*. (D6)
- **Every computed number goes through the modifier stack** (D4: additive within a type, then multiply across types). Never hand-roll a one-off rate formula that bypasses it.
- **Event-bus subscribers are read-only** — they may not mutate state or emit further events; if they must act, they queue an intent for the next tick. (D7)

---

## Architecture guidelines

Layers (see TDD §2). Each owns one job; cross-layer talk uses the defined seams.

- **`engine/`** — generic substrate: clock/tick, event bus, modifier stack, spatial service, seeded RNG, content registry, `simulate()`. No game rules here.
- **`systems/`** — the game: economy, production, placement, inventory, citizens, tech, progression, resilience, stats, achievements. **One folder per system, narrow public surface.** Systems coordinate via the **event bus** and shared services — they never import each other's internals.
- **`state/`** — Zustand stores, selectors, intents. The *only* bridge between React and the sim.
- **`content/`** — TypeScript typed-data definitions (D6), JSON-serializable shape. Pure data, no logic.
- **`ui/`** — dumb presentational components (props in, callbacks out). **`app/`** — window roots that wire selectors → components and callbacks → intents.
- **`persistence/`** — save/load, versioning, migrations, backups, storage adapter (IndexedDB now).
- **`utils/`** / **`types/`** — pure helpers / shared contracts.

**System contract:** a system owns its slice of state and the rules that change it. Everyone else *observes* via events or *reads* via selectors. Computation flows down through the modifier stack; coordination flows sideways through the event bus — this is what keeps the dependency graph acyclic.

---

## State management rules

- **Two stores, by lifetime:** `gameStore` (sim-backed, canonical, **saved**) and `uiStore` (ephemeral view state — active window, selection, hover, camera, overlay — **never saved**). Decision tree: survives reload → `gameStore`; shared across components → `uiStore`; single-component transient → local `useState`.
- **Derive, don't store.** Net rates, time-to-full/empty, efficiency, affordability, badge counts, breakdowns = memoized **selectors**, not stored fields. The modifier stack recomputes; it is the single source for both the number and its explanation.
- **Selectors must respect identity.** State updates immutably with **structural sharing** (D2); a selector that returns a derived object must select **primitives** or use **shallow/value equality**, or it re-renders every tick. Default to selecting the narrowest primitive that works.
- **Intents are the write API.** Validated, applied by systems, deterministic. They're also the granularity for **spatial-only undo** (D5 — undo reverts place/move/remove, never the economy).

---

## UI & performance expectations

- **Components are dumb;** game logic lives in systems and window roots, never in `ui/` components.
- **Sim cadence (1/sec) is decoupled from render cadence.** Don't trigger a render per tick per number — rely on granular selectors so only changed values re-render.
- **Motion animations chase sim truth; they are never the source of truth.** Must be interruptible/skippable (offline catch-up makes many values jump at once — the displayed value must snap correctly).
- **Progressive disclosure is the minimalism strategy:** clean default, depth on hover/select/overlay. The Manage window is the highest minimalism risk — keep it rates-and-problems by default, details one tap away.
- **Tailwind, content-priority responsive:** the HUD and active canvas always fit; secondary panels collapse/dock on small viewports.
- **Performance is earned by discipline, not late optimization:** structural sharing + granular selectors from day one. Stress-test a large city before claiming a milestone done.

---

## Testing practices (R4: sim tested hard, UI smoke-only)

- **Sim/systems: thorough unit tests.** Economy, production, placement/adjacency, citizen growth, save round-trip, and (later) migrations are pure functions — test them as `given state + inputs → expect next state`. Balance claims ("+10% next to forest", "offline caps at 4h") are **executable assertions**.
- **Determinism test is mandatory and early (R7):** same seed + intent log → identical state hash, twice. Add it in M1; never let it regress.
- **Content validation:** a test that every definition's string-ID references resolve (recipes → real resources, tech prereqs → real nodes). Catch bad data at startup/test, never mid-play.
- **UI: smoke + intent tests only.** Does it render; does the button dispatch the right intent. Don't chase component coverage.
- **Run tests before declaring a milestone exit criterion met.** Report failures honestly with output.

---

## Documentation practices

- **Keep the docs and code in sync.** If you change an architectural rule or a binding decision, update the relevant doc (TDD/MVP/ROADMAP) and the decision tables (D/P/R) — don't let code silently diverge from the plan.
- **Record new binding decisions** in the appropriate doc's decision table with a short rationale, the way D1–D7 / P1–P4 / R1–R8 are recorded. Reference them by ID in code comments where a non-obvious choice is made.
- **Comment the *why*, not the *what*.** Match the surrounding file's comment density. Tag tuning values as tuning (subject to balance), not constants of nature.

---

## Git workflow

- The project isn't a git repo yet — `git init` at project start; commit the doc set and scaffold first.
- **Commit/push only when the user asks.** Never commit automatically after a change.
- **Branch off the default branch** for feature work; don't commit directly to `main`.
- **Small, focused commits** with present-tense messages describing the *why*. Group by milestone where natural.
- Don't bypass hooks or signing. If a hook fails, fix the cause.
- Use the **`gh` CLI** for any GitHub operations.

---

## How to implement a new feature

1. **Locate it on the roadmap and confirm scope.** Is it in lean v1.0 (R2) or post-launch? Don't build deferred scope without being asked.
2. **Run the three additivity tests** (TDD §79). If the feature can't be added as one of these, the design is wrong — reconsider before coding:
   - **Data test** — can it be a new content definition (building, resource, recipe, tech, terrain, event)? → add a data file.
   - **Subscriber test** — is it a new *behavior* reacting to existing events (quest, achievement, analytics)? → add an event-bus subscriber.
   - **Modifier test** — does it *change a number* (weather, prestige bonus, challenge penalty)? → add a modifier source.
   - **Global-system test** — is it a world-influencing module (threats, weather, seasons)? → implement the `GlobalSystem` interface and register it.
3. **Find the one folder it belongs in.** A feature should touch one system folder plus, at most, data and a selector/intent. If it forces edits across many systems, the boundaries are being violated — stop and reconsider.
4. **Wire it into the running game in the same change** (vertical slice). No isolated components to "integrate later."
5. **Add the sim tests** (and content validation if it adds data). UI gets a smoke test.
6. **Prefer the smaller design.** Before adding a system, a flag, or an abstraction, check whether existing seams already carry it.

## How to make an architectural decision

- **Honor the recorded decisions** (D1–D7, P1–P4, R1–R8). Don't re-litigate them; if you think one is wrong, say so explicitly and ask — don't silently diverge.
- **Default to the existing seams.** The modifier stack, event bus, content registry, component entities, layered state, and clock/spatial services are the answer to most "where does this go?" questions.
- **No speculative abstraction.** Add indirection only for a named, current need. Extensibility comes from the seven seams, not from new layers.
- **When a decision is genuinely the user's** (game feel, scope, balance, anything that branches what gets built), **ask** — present 2–4 concrete options with a recommendation, the way prior decisions were made. When it's an engineering best-practice with an obvious default, pick it and note it.
- **Surface tradeoffs honestly.** If a request would erode determinism, the UI/sim boundary, save compatibility, or legibility, flag it before proceeding.
