# MVP Definition — *Cozy Optimization City-Builder*

> The smallest buildable, playable, testable version of the game that can honestly answer **one question:**
>
> ### "Is the core gameplay loop engaging enough that players want to keep playing?"
>
> Everything in this document is chosen to answer that question and nothing else. When a feature does not help answer it, it is postponed — on purpose.

**Companion documents:** [GDD.md](GDD.md) (design) · [TDD.md](TDD.md) (architecture).
**Target version:** 0.1
**Last updated:** 2026-06-28

---

## Resolved MVP parameters (developer review pass)

Locked decisions from the parameter review. The sections below reflect them.

| # | Parameter | Decision | Developer note |
|---|---|---|---|
| P1 | **Staffing model** | **Linear to a cap.** Output scales linearly with assigned workers up to the building's max (0/2 = 0%, 1/2 = 50%, 2/2 = 100%). | Forgiving and intuitive; no "optimal vs max" curve yet. Drives the production formula and the on-building −/+ UX. |
| P2 | **Map generation** | **Seeded procedural** — terrain generated from a seed. | Adds a generator (lands in M1). **For the playtest build, pin a known seed (or a small curated set)** so testers get comparable conditions; the RNG must be seeded per TDD §82 anyway, so this is free. |
| P3 | **Playtest platform** | **Browser (web) build.** Distribute by URL; saves via IndexedDB. | Matches GDD web-first; lowest friction for testers. Tauri desktop deferred. The persistence storage adapter (TDD §8.7) targets IndexedDB for now. |
| P4 | **Offline cap & rate** | **~4h cap, full rate.** | Generous check-in reward without huge spans; ~14.4k ticks at 1/sec — replays instantly. |

**First-pass tuning values** (prototype starting points — *tune by feel, not frozen*):

| Thing | Start value | | Thing | Start value |
|---|---|---|---|---|
| Start resources / pop | 0 / 3 | | Forest adjacency | +20% per adj. Forest, orthogonal, max +80% |
| Manual tap | +1 Wood, no cooldown (~25 to first build) | | Quarry | 40 Wood · 1 Stone/s · 2 wk · on rock |
| Lumber Camp | 25 Wood · 1 Wood/s · 2 wk | | Farm | 30 Wood +10 Stone · 2 Food/s · 2 wk |
| House | 20 Wood +10 Stone · +4 pop · 0 wk | | Market | 50 Wood +30 Stone · +15% in radius 2 · 0 wk |
| Food drain | 0.1 Food/s per citizen (incl. idle) | | Pop growth | ±1 / ~20s (surplus+housing / deficit) |
| Grid start | 6×6, partially terrained | | Expansion | +1 ring/buy, escalating cost |
| Unlock cadence | Start: Lumber Camp+House+Farm → Quarry @ 3 buildings → Market @ pop 8 | | Save | single slot, autosave ~10s + on close |

---

## 0. The guiding principle: validate the bet, cut everything else

The GDD names its own top risk (Risk 1): *the idle economy and the spatial board might feel like two bolted-together games instead of one.* That fusion is the entire reason this game exists. So the MVP's design rule is:

> **Keep the smallest possible version of the fusion — gather → buy → place *where it matters* → staff → produce → reinvest — and delete every system that isn't required to feel it.**

This cuts in two directions, and both matter:

- **We do *not* cut placement to ship faster.** A clicker with no meaningful board would ship sooner but would validate a *different game*. Placement with at least one adjacency relationship that changes your numbers is non-negotiable — it *is* the thing under test. (The GDD's own review, finding F5, says the spatial hook arrives too late; the MVP deliberately brings it forward to the very first hours.)
- **We *do* cut almost everything else** — eras, tech tree, threats, happiness, chains, districts, logistics, automation. None of them are needed to answer the core question, and each one is balance risk and build time. We add them *after* the loop is proven fun, not before.

Every recommendation below is biased toward **removing complexity**. Where I keep something, I say why the loop breaks without it.

---

## 1. The smallest complete loop

The MVP must demonstrate the *whole* loop, but with the *fewest* moving parts on each step. Here is the minimum:

```
   ┌─► GATHER ──► BUY ──► PLACE (on a grid, adjacency matters) ──► STAFF ──► PRODUCE ──┐
   │   (tap at    (spend   (from inventory, where you put it      (assign   (resources    │
   │    first,     wood/    changes its output)                    citizens) tick up)      │
   │    then       stone)                                                                  │
   │    auto)                                                                              │
   └──────────────────────────── REINVEST / EXPAND / OPTIMIZE ◄───────────────────────────┘
                                  (buy more · expand land · rearrange for synergy)
```

Each step's MVP form:

| Step | MVP form | Why this is the minimum |
|---|---|---|
| **Gather** | Tap a resource node for Wood, until you can build a producer (GDD "Loop 0"). | Solves the cold-start problem and delivers the first hit of the core fantasy ("I did it by hand → now it does it for me") in ~60 seconds. Cheap to build, retention-critical. |
| **Buy** | Spend resources in a Build drawer; item goes to **inventory**, not the world. | The purchase≠placement split is a *distinctive* of the game and must be tested early — it's unusual UX and we need to know if players grasp it. |
| **Place** | Drag from inventory onto a grid lot; **at least one adjacency rule changes the output**. | This is the differentiator. Without "where you put it matters," we aren't testing this game. |
| **Staff** | Assign citizens (an aggregate pool) to building slots, *directly on the building*. | The second optimization axis (who works where). Kept, but stripped of all granularity. |
| **Produce** | Staffed buildings tick out resources each second. | The idle engine. |
| **Reinvest / Expand / Optimize** | Buy more, expand the grid when full, rearrange for better adjacency. | This is where "just one more building" and the optimization pull live — the heart of retention. |

If any one of these steps is missing, the loop is incomplete and the playtest can't answer the question. If anything *beyond* these is present in 0.1, it's probably scope creep.

---

## 2. Minimum content (the actual numbers)

The discipline here is: **just enough variety to create a decision, never more.** A single binding constraint with no alternatives isn't a decision; ten resources is a spreadsheet. The floor that still produces real tradeoffs:

### Resources — **3**
| Resource | Source | Role |
|---|---|---|
| **Wood** | Manual tap → Lumber Camp | Primary build currency; the cold-start resource. |
| **Stone** | Quarry | Second build currency — creates a *two-input* purchase tension (you're rarely flush in both). |
| **Food** | Farm | The **sink** and the population-growth gate. Without a sink, resources only ever pile up and the economy has no pressure. |

*Why 3 and not 2:* two resources collapse "what can I afford" into a single axis; the third (a consumable sink) is what makes population a real loop and keeps the binding constraint shifting between "need more wood/stone" and "need more food/workers." *Why not 4+:* a refined/chained resource (e.g. Planks) is **depth**, not **core loop** — it's the first thing to add *after* the MVP, not part of it.

### Buildings — **5**
| Building | Produces / does | Placement logic it teaches |
|---|---|---|
| **Lumber Camp** | Wood; **+bonus per adjacent Forest tile** | Terrain adjacency — *the* must-have spatial rule. |
| **Quarry** | Stone; terrain-locked to a rock node | Terrain-locked siting (scarce good spots). |
| **Farm** | Food | The sink feeder; competes with everything for land. |
| **House** | Population capacity | Housing-vs-production land tension. |
| **Market** | **+% to producers within a radius** | Building-to-building (radius/coverage) adjacency — proves rearrangement creates synergy. |

*Why these five:* together they exercise **two different kinds of placement decision** (terrain adjacency on the Lumber Camp; radius coverage on the Market) plus the land-competition tension (Houses vs. Farms vs. producers). That's the minimum that makes the board a *puzzle* rather than a parking lot. *Cuttable under pressure:* the Market is the one that can slip a milestone if needed — but then terrain adjacency (Lumber Camp + Forest) becomes the sole, non-negotiable proof that placement matters.

### Citizens — **aggregate pool only**
- A single population **count**, not named individuals (per GDD §44 — individuals are charming at 5 and misery at 150).
- **Assign / unassign** to building slots; idle citizens are a visible, actionable state. **Staffing is linear-to-cap (P1):** a building at 1 of 2 workers produces 50% — partial staffing partly works, so understaffing is a soft penalty, not an off-switch.
- **Each citizen consumes food (P-tuning: 0.1 Food/s, idle included)**, so population is an ongoing cost you must feed — not just a one-time growth gate. This is what gives the economy continuous pressure.
- Population **grows toward housing capacity when there's a food surplus**, declines below the food line (recoverable).
- **No happiness, no skill, no experience, no automation** in 0.1.

*Why cut happiness:* the GDD's own review (F3) flags happiness as a balance landmine, and the population loop is already complete with just two gates (Food + Housing). Happiness is a *third* lever we don't need to learn whether the loop is fun — it's pure added risk for 0.1. This is the single biggest "remove complexity" call in the document.

### Upgrades — **0 explicit upgrade mechanics**
Progression in 0.1 comes from **buying more buildings, expanding land, and optimizing layout** — not from an upgrade/sidegrade system. Per-building upgrades, sidegrades, and tiers are postponed.

*Why:* "buy more + place better + expand" is already a complete progression loop. Upgrades add a parallel system to balance before we know the base loop holds.

### Progression system — **1: milestone-based unlock cadence**
The only progression spine in 0.1: reaching simple thresholds (population N, building count N) **unlocks the next building type**, gated 3–4 steps deep (e.g. start with Lumber Camp + tap-gather → unlock Quarry → unlock Farm + House → unlock Market). Plus a **land-expansion** action (spend resources to reveal more lots) as the spatial brake/pressure.

*Why this instead of eras/tech tree:* it delivers the "just one more unlock" pull (Experience Goal 2) for almost no cost — it's a few `if pop >= N` checks — while **eras, the tech tree, and Research Points are entirely postponed.** Those are the *depth* systems; the MVP tests the *core loop*, and the core loop doesn't need them to be engaging for a first session.

**Content summary:** 3 resources · 5 buildings · 1 citizen pool (Food+Housing gated) · 0 upgrades · 1 progression spine (unlock-by-milestone) · 2 adjacency rules (terrain + radius). That is the floor that still produces genuine decisions.

---

## 3. Minimum UI (minimal *and* polished)

The full game targets three windows (Build · Manage · City). **The MVP does not need three full screens.** A polished MVP can run the entire loop on essentially **one screen plus two lightweight drawers**, which is both less to build and less to overwhelm a first-time player.

```
┌──────────────────────────────────────────────────────────────┐
│  HUD:  🪵 240 ▲   🪨 90 ▲   🌾 55 ▼   👤 9/12 (3 idle ⟵)      │ ← always visible
│        "Next: 3 idle citizens — assign them or build a Farm"   │ ← the "what do I do?" hint
├──────────────────────────────────────────────────────────────┤
│                                                                │
│                   THE CITY GRID  (the whole game)              │
│        place from inventory · tap a building to select         │
│        selected → panel: assign −/+ · adjacency bonus · remove │
│                                                                │
├──────────────────────────────────────────────────────────────┤
│  [ 🏗 Build ▸ drawer ]   inventory tray: 🏭×1 🏠×2   [+ Expand]│
└──────────────────────────────────────────────────────────────┘
```

What's in and why:

- **The City grid is the whole screen** — it's the differentiator; it must be front and center, not a tab you visit.
- **Worker assignment happens *on the building*** (select → −/+), which **eliminates the entire Manage/Resources dashboard window** for the MVP. The dense ledger is the GDD's own highest-risk-for-minimalism screen (§18); we don't need it to run the loop.
- **The HUD carries the economy at a glance** — resources, rates, population assigned/idle — plus **one "what should I do next?" hint** surfacing the current bottleneck (serves Experience Goal 2 and tells us in playtest whether players ever feel lost).
- **Build is a slide-in drawer**, not a full window — buy → it drops into the inventory tray.
- **The inventory tray + drag-to-place** makes the purchase≠placement split tangible.
- **Live adjacency preview while dragging** ("✦ +10% next to Forest") — this is a *must-have*, not polish: without it, placement is guesswork and the spatial loop can't be evaluated.

**Polish bar for 0.1** (cheap, high-impact): smooth meter/number interpolation (Motion), a satisfying placement animation, ambient "numbers tick up" feedback, and a short first-run nudge that teaches buy→place. Polish here means *the core loop feels good and legible*, not breadth of content.

**Postponed UI:** the full Manage/Resources window, contribution-breakdown popovers, overlay heatmaps, blueprint mode, compare/favorites, statistics graphs. All are refinements of a loop we haven't yet proven.

---

## 4. Save/load & offline progression

### Save/load — **essential**
You cannot test *retention* without persistence, so this ships in 0.1:
- **Single save slot, autosave** (throttled on meaningful actions + on app close/background, per TDD §8.2).
- **Versioned save from day one** (cheap, and the TDD's reserved-slot approach means future features won't force a break). **No migration code needed yet** — there's only one version.
- **One backup copy** to recover from a corrupt write. (Rolling backups + a migration chain are postponed — there's nothing to migrate from.)

### Offline progression — **minimal, but present**
This is an *idle* builder; without any offline catch-up we'd be testing a builder, not an idle builder. But it's also nearly free given the architecture: per TDD decision **D1**, the sim is deterministic and ticks at 1/sec, so offline catch-up is literally *"replay N ticks on load,"* not a separate math model.
- On load: compute elapsed time, **replay the same fixed-step sim up to a 4-hour cap (P4), at full rate**, show a one-line **"Welcome back: +X wood, +Y food, +1 citizen"** summary.
- **The 4h cap** keeps absence a gift, not an obligation, and means at most ~14.4k ticks to replay — effectively instant.
- **No threats, no offline events** to resolve (there are no threats in the MVP at all) — so offline is purely a pleasant "stuff happened while you were gone," which is exactly the feeling we want to test.

*Why minimal:* offline is a *retention* hook, not a *core-loop* hook — so it gets the thinnest version that the deterministic sim makes almost-free, and nothing more.

---

## 5. Features intentionally postponed (and why)

Postponing these is the *point* of the MVP. Each is deferred because it does not help answer "is the loop fun?" — and several are explicit balance risks per the GDD's own internal review.

| Postponed feature | Why it waits |
|---|---|
| **Threats / Resilience ("weather, not war")** | The highest balance risk in the game and, per GDD review F7, low value for the cozy *primary* audience. We must first prove the *calm* loop is engaging (GDD Risk 2) before adding the rhythm layer. Cutting this also removes a huge amount of design/build/balance work from 0.1. |
| **Eras (all but the first)** | Eras are the *depth-over-time* system; the MVP tests the *first-session* loop. Six eras is the multi-month build. |
| **Tech tree + Research Points** | Progression in 0.1 is unlock-by-milestone, which delivers the same "next unlock" pull for a fraction of the cost. |
| **Production chains / refined resources** | Depth, not core loop. The single most valuable *first* post-MVP addition — but not needed to feel the loop. |
| **Happiness** | A balance landmine (GDD F3); the population loop works on Food+Housing alone. |
| **Workforce skill / experience / automation** | Anti-tedium systems for a *large* city; irrelevant at MVP scale. |
| **Districts, roads, logistics, nuisance, terrain variety** | Spatial *depth*; the MVP proves spatial *relevance* with two adjacency rules first. |
| **Achievements, challenges, city rating, prestige** | All are queries over a stats backbone and a proven loop — additive later, useless before the loop is validated. |
| **Weather, seasons, disasters, trade, multiple cities, mods, decorations** | The TDD's "build the seams, defer the features" list (§88). The seams exist; the features wait for a named need. |
| **Full Manage/Resources window, overlays, breakdown popovers, blueprint mode** | UI depth for a loop we haven't yet proven. |

**Architectural note:** even though these are postponed, the TDD's *seams* (§88 — content registry, component entities, headless deterministic sim, event bus, modifier stack, layered versioned saves, clock/spatial services, stats backbone) are built in the MVP because they are *cheap early and ruinous to retrofit*. We defer **features**, not **seams**. This is what lets every postponed item later slot in as an addition rather than a rewrite.

---

## 6. Success criteria — when is the MVP "done"?

The MVP is complete when it can **credibly answer the core question with real players.** That means both *engineering completeness* and *validation outcomes*.

### Engineering "done" (the build is ready to test)
- A player can complete the full loop (gather → buy → place → staff → produce → reinvest → expand) end to end with no dev intervention.
- The game runs stably for a 30+ minute session; saves and reloads reliably; offline catch-up produces a sane "welcome back."
- At least one terrain adjacency rule and the radius rule visibly change production numbers, and the number is *traceable* (the player can see why).

### Validation "done" (we have our answer)
These are what the playtest measures — the criteria that define whether the *bet* landed:

1. **Players complete the loop unprompted** in their first session, including grasping the buy→inventory→place split, without confusion.
2. **Players voluntarily rearrange at least one building for a better bonus** — the single most important signal, because it means the spatial layer is *fun*, not just present (validates Risk 1 / Pillar 2).
3. **Players report the placement mattered to their economy** — i.e. the two layers felt like *one game* (the central bet).
4. **The "just one more building" pull is observed** — players keep going past the point they intended to stop.
5. **Players can answer "why is this number what it is?"** — legibility holds (Pillar 5).
6. **Retention signal:** a meaningful share return for a second session, and median first-session length clears a target (e.g. ~15+ minutes) without threats or pressure propping it up (validates Risk 2 — calm isn't boring).

If criteria **2 and 3** fail, the core thesis is in question and we iterate on adjacency/placement *before* building any breadth. That is exactly the decision the MVP exists to inform.

---

## 7. Assumptions & risks to validate in playtesting

The MVP is a bet on these assumptions. The playtest exists to confirm or kill them — list them explicitly so we're testing, not hoping.

| # | Assumption / risk | What we watch for | If it's wrong |
|---|---|---|---|
| **A1** | **Placement is fun enough to differentiate** (the central bet, GDD Risk 1). | Do players rearrange voluntarily? Does adjacency change their decisions? | Strengthen adjacency feedback/payoff before adding *any* breadth. |
| **A2** | **Calm without threats isn't boring** (GDD Risk 2). | Does the loop sustain a 15+ min session on optimization pull alone? | The threat layer becomes higher-priority than planned — but we'll know it's *needed*, not assumed. |
| **A3** | **The manual→automated hook lands in ~60s.** | Time-to-first-producer; do players feel the "now it does it for me" beat? | Rework Loop 0 / first unlock pacing. |
| **A4** | **Buy→inventory→place is understood, not confusing.** | Do players know how to get a bought building into the world? | Add teaching/UX, or reconsider the split's prominence. |
| **A5** | **Assigning workers on the grid is intuitive, not tedious.** | Do players staff buildings without prompting? Does it feel like busywork? | Simplify assignment (auto-staff suggestion) earlier than planned. |
| **A6** | **3 resources / 5 buildings is enough to be interesting.** | Do players hit a decision worth thinking about, or solve it trivially? | Add the first production chain (the planned next step) sooner. |
| **A7** | **Adjacency is tuned in the "matters but isn't solved" band** (GDD Risk 3). | Does one obvious optimal layout emerge? Or does placement feel pointless? | Retune bonus magnitudes / add a competing adjacency. |
| **A8** | **Offline catch-up delights rather than confuses.** | Reaction to the "welcome back" summary. | Simplify/clarify the summary; adjust the cap. |
| **A9** | **The seeded generator (P2) reliably makes *good* maps.** | Do generated maps give a fair, interesting starting puzzle — enough forest/rock/water, not a degenerate or trivial layout? | Constrain the generator (guaranteed minimum resource nodes), or fall back to a curated seed set for the playtest. The pinned-seed build de-risks this for v0.1. |

---

## 8. Development roadmap — vertical slices, each one playable

The ordering principle: **get the whole loop playable as early as possible, then deepen it.** Each milestone produces a build you can actually play and learn from; each builds directly on the last; none is an isolated system shelved for later integration.

A note on architecture: **M0 stands up the TDD seams** (tick engine, layered state, content registry, modifier stack, event bus, save skeleton) even though the *features* riding on them are thin. They're cheap now and ruinous to retrofit (TDD §88).

---

### **M0 — The idle spine** *(playable: numbers go up and persist)*
- Tick engine (1/sec, deterministic — TDD D1), layered state, save/load skeleton (**IndexedDB adapter, browser target — P3**), content registry, modifier stack (trivial at first), **seeded RNG** (needed now so the M1 map generator is deterministic).
- **Manual gather:** tap a node for Wood.
- Buy **one** auto-producer (Lumber Camp) — *auto-placed for now, no grid yet* — which produces Wood passively.
- **Playable result:** tap → buy → passive income → it persists across reload. The idle skeleton works end to end.
- **Why first:** proves the engine, the save loop, and the manual→automated hook (A3) with the least possible content. *Not yet spatial — that's deliberately next.*

### **M1 — The board** *(playable: placement matters)*
- The **grid**, a **seeded procedural map generator (P2)** producing terrain (forest cluster, rock node, water edge), the **inventory**, **drag-to-place**, and **terrain adjacency** (Lumber Camp gains per adjacent Forest tile, orthogonal) with **live drag preview**.
- **Pin a known seed (or a tiny curated set) for the playtest build** so every tester faces comparable terrain — feedback stays comparable even though the generator is procedural.
- Bought buildings now go to inventory and must be placed.
- **Playable result:** the differentiator is in the game — where you put the Lumber Camp changes your Wood rate.
- **Why second:** this is the bet (A1, A4, A7). Get it in front of testers ASAP; everything after deepens a loop that now *has its hook*.

### **M2 — Labor** *(playable: the second optimization axis)*
- **Citizen pool**, **assign/unassign on the building**, and the **Food + Housing growth loop**. Add **Farm**, **House**, **Quarry** (and Stone as a resource).
- Buildings now require staffing to produce.
- **Playable result:** the full GDD loop — gather → buy → place → **staff** → produce → reinvest — is now complete.
- **Why third:** with placement proven, add the *who-works-where* axis and the resource sink that gives the economy pressure (A5, A6).

### **M3 — Optimize & expand** *(playable: the full retention loop)*
- **Market** (radius adjacency — the second spatial rule), **land expansion**, and the **milestone unlock cadence** (the progression spine).
- **Playable result:** buy more → expand when full → rearrange for synergy → unlock the next thing. The "just one more building" loop is fully present.
- **Why fourth:** this is the loop the success criteria actually measure (criteria 2, 4). After this milestone, the game is *substantively testable* for the core question.

### **M4 — The idle identity** *(playable: rewarding to leave and return)*
- **Offline catch-up** (replay capped ticks on load) + **"welcome back" summary**; harden autosave + backup; the HUD **"what should I do next?"** bottleneck hint.
- **Playable result:** stepping away and returning feels like a gift — the idle promise lands.
- **Why fifth:** retention features layered on a loop already proven fun in-session (A2, A8).

### **M5 — Juice & playtest readiness** *(playable: the polished 0.1)*
- Motion polish (number/meter interpolation, placement feel), first-run teaching for buy→place, and **legibility** (tap a building/resource to see why a number is what it is).
- **Playable result:** the 0.1 that meets both the engineering *and* polish bars in §6 — ready to put in front of real players.
- **Why last:** polish a complete loop; polishing an incomplete one wastes effort on parts that may still change.

---

### Roadmap at a glance
```
M0 spine ──► M1 board ──► M2 labor ──► M3 optimize/expand ──► M4 idle ──► M5 polish
 (idle      (placement   (staffing +   (the full retention   (offline +   (juice +
  works)     matters)     the sink)      loop + unlocks)       welcome)     teaching)
            └──────────────── playable & testable from here on ─────────────────┘
```

The earliest *honest* core-question test is after **M3**; M4–M5 raise it from "testable" to "fairly judged." If M1–M3 reveal the spatial loop isn't landing (A1), we iterate there **before** spending M4–M5 — which is the whole reason the differentiator is front-loaded.

---

## 9. The one-paragraph summary

Build the smallest thing that still contains the *fusion*: tap to gather, buy with two currencies, place on a grid where **adjacency visibly changes your output**, staff with an aggregate citizen pool gated by **food and housing**, watch resources tick, and reinvest into more buildings, more land, and the next unlock. **3 resources, 5 buildings, no happiness, no eras, no tech tree, no threats, no chains** — one screen plus two drawers, saved locally with a thin capped offline catch-up. Front-load the spatial hook so the central bet is tested first, keep every architectural seam but defer every feature riding on it, and judge success not by how much it contains but by whether players *voluntarily rearrange their city and come back for a second session.*
