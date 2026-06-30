# Game Design Document — *Working Title: TBD*
### A minimalist cozy optimization city-builder (active-first, idle-friendly)

---

**Document type:** Single Source of Truth (SSOT) for development.
**Audience:** development team + AI coding assistants.
**Status:** Compiled v1.0 — all major design decisions finalized. Sections marked *(Open)* contain unresolved tuning/scope items only.
**Companion doc:** `GDD.md` is the design-rationale archive (the "why," the internal review, and the full decisions log). This document is the implementation spec; where the two ever disagree, *this document wins*.
**Last updated:** 2026-06-28.

#### How to use this document
- Each system section is written as a **contract**: what it does, its data, its rules, and how it connects to other systems.
- **Bold MUST/SHOULD** flag hard vs. soft requirements.
- Numeric values labeled *(tuning)* are starting points, not fixed; the *relationships* are the design.
- Cross-references use `§N`.
- Build order is governed by §20 (Milestone Roadmap); v1 is a **vertical slice (Eras 1–3)**.

---

## Table of Contents
1. Executive Summary
2. Vision Statement & Design Pillars
3. Target Audience, Platform & Business Model
4. Core Gameplay Loop
5. Core Systems (overview + the three screens)
6. Buildings
7. Citizens
8. Resource Economy
9. City Building
10. Technology Tree
11. Progression
12. User Interface
13. Save System
14. Offline Progression
15. Future Expansion (incl. Prestige)
16. Balancing Philosophy
17. Risks
18. Open Questions
19. Milestone Roadmap
20. Appendix: Technical Architecture & Glossary

---

## 1. Executive Summary

This is a **minimalist cozy optimization city-builder** in which the player turns an empty landscape into a thriving city through three tightly linked activities: **gathering resources, placing buildings, and assigning citizens to work them.**

Its differentiator is the **fusion of two optimization layers most games in each parent genre keep separate**:
- an **economic layer** (resources, production chains, technology), and
- a **spatial layer** (a meaningful city board where *where* you place a building changes what it does).

The economy **routes through space** (production depends on adjacency and logistics), so the two layers reinforce each other rather than sitting side by side. The game is **active-first** — the fun is *optimizing a living system* — with **idle-friendly pacing** (capped offline catch-up) that respects players who step away. It is **calm by default** (no fail state, no timers, no twitch input), with stakes supplied by **telegraphed, recoverable crises** ("weather, not war").

Progression spans six eras, each introducing a **new mechanic** (not just bigger numbers), so the game deepens over ~10–20 hours and continues via replay and a future prestige system. It is a **free, non-monetized** game with **no ads, IAP, or dark patterns** — which structurally guarantees its calm, time-respecting ethos.

**Target build:** Web (TypeScript / HTML5), clean 2D flat/vector art. **v1 ships as a vertical slice (Eras 1–3).**

---

## 2. Vision Statement & Design Pillars

### Vision
> **The most relaxing optimization game on the market: a city-builder where every number that grows is something you *placed*, and every layout you perfect is something you can *feel*.**

Every feature is vetted against one question: **"Does this make optimization more satisfying and the city more alive, without making the game stressful, punishing, or cluttered?"** Tension is welcome; *anxiety* is not.

### Design Pillars (ranked; higher pillar wins conflicts)
1. **Optimization Is the Game, Not the Chore.** The fun is making a system *better*, not bigger.
2. **Space Has Meaning.** The city is a mechanical board, never wallpaper.
3. **Calm Baseline, Meaningful Stakes ("Weather, Not War").** Calm default, punctuated by telegraphed, recoverable crises governed by the Threat Charter (§7.6).
4. **Every Decision Is a Tradeoff.** Avoid dominant strategies; keep buy/expand/hire/research/rearrange in tension.
5. **Legibility Over Realism.** Every effect is visible and traceable; clarity beats simulation fidelity.
6. **Depth Through New Mechanics, Not Bigger Numbers.** Each era changes *what* you optimize.
7. **Simple Surface, Deep Interior.** Graspable in 90 seconds; optimizations remain after 30 hours.
8. **Respect the Player's Time and Attention.** 30-second and 3-hour sessions both feel complete; absence is never punished (default mode).

### Player Experience Goals (the emotions we engineer)
- "I made this run beautifully." (pride in a legible, efficient city)
- "Just one more building." (gentle forward pull)
- "Oh — I could rearrange this." (recurring optimization epiphanies)
- "It's working even when I'm not." (reassuring passive progress)
- "I saw it coming, and I handled it." (weathering a crisis with built systems)
- "I understand exactly why this happened." (total legibility)

### Core Fantasy
> **"I am the quiet architect of a place that thrives because I understood it."** — creation + mastery + stewardship, with a thread of resilience.

---

## 3. Target Audience, Platform & Business Model

### Audience (priority order)
1. **Cozy Optimizer (primary).** Plays to relax; loves efficient systems; will happily rearrange for a 4% gain. (Dorfromantik, Mini Motorways, peaceful Factorio, Stardew.)
2. **Idle-Adjacent Snacker (secondary).** Likes short check-in sessions, steady unlocks, progress that survives stepping away. Served *honestly* via idle-friendly pacing — **not** promised hands-off play.
3. **Systems Tourist (tertiary).** Learns a system, optimizes hard for 10–30h, completes it. Drives word-of-mouth; served by tech divergence, challenges, and (future) prestige.

### Platform & Business Model (final)
- **Platform:** **Web (TypeScript / HTML5)**, open-web distribution; optional desktop wrapper (Tauri/Electron) later. Minimalist UI keeps a future touch/mobile build open.
- **Business model:** **Free, non-monetized.** No ads, no IAP, no premium tier. This *structurally* enforces the "pull, not pressure" ethos (§16): with nothing to sell, there is no incentive to manufacture pressure.

---

## 4. Core Gameplay Loop

The loop is an **engine of interlocking sub-loops**, not a linear chain. At the center is one recurring decision; sub-loops feed it and are fed by it. Every productive loop has a **brake** (negative feedback) that keeps growth from running away — the brakes are where the meaningful decisions live.

### 4.1 The central decision
> **"What do I do with what I just earned?"** — among **Buy · Place · Hire · Assign · Research · Rearrange · Reserve · Expand**, each with an opportunity cost.

### 4.2 The five sub-loops (and their brakes)
| Sub-loop | Cycle | Brake |
|---|---|---|
| **Production (economy)** | produce → reinvest → produce more | storage caps; upkeep |
| **Population (labor)** | grow → assign → house → grow | happiness; housing cap; food |
| **Spatial** | place → observe synergies → rearrange | finite land; diminishing adjacency |
| **Research** | produce RP → unlock new *verbs* → reshape loops | RP scarcity; prereq gates |
| **Resilience** | threat warns → prepare → weather → recover | threats scale with city size |

### 4.3 The three timescales
- **Minute-to-minute (heartbeat, ~10s–5m):** `Observe → Spot a bottleneck/opportunity → Decide → Act → Watch it resolve`. The UI **MUST** always surface the current binding constraint. **Loop 0 (cold start):** the player hand-gathers the first resources (one tap), then builds the first extractor that gathers *for* them — delivering the core fantasy in <60s.
- **Session (minutes–hours):** reach the next unlock / era; raise the City Rating.
- **Long-term (eras → replay):** advance through eras (each a new mechanic), then replay/prestige.

### 4.4 The anti-"bigger numbers" doctrine
The **binding constraint shifts over time** (raw resources → land → labor → logistics/energy → stability → grand efficiency). Because *what's stopping you* keeps changing, the optimal strategy keeps changing — you are always solving a *different* problem, not a bigger copy of the old one. This is our #1 longevity mechanism.

---

## 5. Core Systems (overview)

The game is one simulation viewed through **three screens** sharing one persistent HUD frame. The windows map 1:1 onto the loop verbs and share one interaction grammar: **Select → inspect → act.**

| Window | Loop verbs | One-sentence job |
|---|---|---|
| **Build** (§12.2) | Buy, Research | Decide *what to invest in*. |
| **Manage** (§12.3) | Hire, Assign, Reserve | Decide *who works where* and keep the economy balanced. |
| **City** (§12.4) | Place, Move, Rearrange, Expand | Decide *where things go* and watch it run. |

**Persistent HUD (all windows):** curated key resources w/ net-rate arrows; citizen summary (assigned/total); current era; telegraphed-threat indicator; a glanceable **"current bottleneck" hint**. Tapping any resource opens its contribution breakdown from anywhere.

**Key system-wide contracts:**
- **Purchase ≠ placement.** Buying a building puts it in **inventory**; it becomes active only when **placed** (City) and **staffed** (Manage).
- **Everything is traceable.** Any number can be opened to show its sources (the modifier stack, §20).
- **Relocation is cheap and non-destructive.** The board is a playground, never a punishment.

---

## 6. Buildings

### 6.1 Building anatomy (the data schema — implement to this)
Every building is a **data definition** (no hardcoded behavior), referenced by string ID:

```
Building {
  id, name, category
  footprint:        lots occupied (1x1, 1x2, 2x2…)
  placement_rules:  terrain/node requirements (e.g. "on Forest", "adjacent to Water")
  inputs:           [{resource, rate}]            // consumed/sec when running
  outputs:          [{resource, rate}]            // produced/sec when staffed
  workers:          {required, optimal, max}      // staffing curve (§7.4)
  upkeep:           [{resource, rate}]            // ongoing cost to exist
  adjacency_profile:[{target, effect}]           // likes/dislikes (§6.3)
  range:            service/logistics radius (if any)
  nuisance:         {type, radius, severity}     // pollution/noise to neighbors
  upgrade_path:     [next tier ids]
}
```

### 6.2 Categories (each has distinct placement logic)
| Category | Examples | Placement logic |
|---|---|---|
| **Extractors** | Lumber Camp, Quarry, Farm, Mine | Terrain-locked: on/adjacent to a resource node; small gathering radius |
| **Refineries** | Sawmill, Smelter, Mill | Want input adjacency (near their extractor) |
| **Factories** | Toolworks, Machine Shop, Foundry | Multi-input; want a supply convergence point |
| **Housing** | Tent, House, Apartment | Services near, nuisance far; density tiers |
| **Civic / Service** | Market, Well, School, Clinic, Park | Radius buildings; placement = coverage |
| **Logistics** | Road, Warehouse, Depot, Rail | Define the network topology (§9) |
| **Research** | Library, Academy, Lab | Near housing (workers) + supply |
| **Power** *(Industrial+)* | Generator, Plant, Solar | Throughput over a network; nuisance-heavy |
| **Wonders / Unique** *(late)* | Landmarks | One-of-a-kind, global effects |
| **Decoration** *(future)* | Parks, plazas | Minor amenity; uses space with purpose |

### 6.3 Adjacency (the core spatial puzzle)
Adjacency is **two-sided** — buildings have **likes and dislikes** — which is what makes layout a tradeoff rather than a "cram everything together" checklist.

| Type | Example | Effect |
|---|---|---|
| **Input adjacency (+)** | Sawmill ↔ Forest/Lumber Camp | +output, −logistics need |
| **Synergy adjacency (+)** | Market ↔ Houses | +happiness/efficiency |
| **Nuisance adjacency (−)** | Factory ↔ Houses | −happiness, −efficiency |
| **Crowding adjacency (−)** | Many identical buildings stacked | diminishing/penalized |

**Rules:** diminishing returns on repeated bonuses (e.g. +10%, +6%, +3% *(tuning)*); positive and negative can coexist on one lot (the player weighs *net* value); **bonuses MUST be previewed live while dragging** (the ghost shows the exact net effect). Magnitudes are tuning; the *relationships* are the design.

### 6.4 Districts (emergent regional layer)
When **N related buildings cluster** (3 / 6 / 10 *(tuning)*) they auto-form a **district** with an escalating shared bonus — **no zoning tool** (emergence keeps UI minimal). Bigger districts give a better shared multiplier but with **rising downsides** (concentrated nuisance, heavier logistics demand), so optimal district size is a *balance point*, not "max."

---

## 7. Citizens

### 7.1 Model
- **Population is an aggregate pool** (a count); age/dependents abstracted — population *is* the labor pool. **No named individuals** (this is the #1 anti-tedium decision).
- Each citizen holds **one job**; unassigned = **idle** (a visible, actionable state).
- One unified **Workforce Skill** vector (§7.5), **attached to workers, not building locations** — so relocating a building never destroys skill.
- **Happiness** (§7.3) is the major city-wide lever.

### 7.2 Hiring / population growth
Population grows **organically**, the player steers the *rate*:
- Growth needs **housing capacity + food + happiness**; with surplus it grows toward housing cap.
- Below the food line, population **declines (emigration, not death)** to a **housing-derived floor** (§8.7).
- **Grows while idle** (capped, §14). Levers: build/upgrade housing; raise happiness; secure food.

### 7.3 Happiness
- **Derived, never stored** (0–100), from housing quality, luxury consumption, service coverage, nuisance, food, overcrowding.
- **Primary effect = population growth/retention** (scales output *indirectly via more workers*).
- **Secondary effect = a mild, banded efficiency nudge** (Unhappy −/ Content neutral / Thriving +), **capped — not an uncapped global multiplier**. This deliberately prevents a dominant-strategy/feedback-spiral.
- Sustained *Unhappy* can trigger a telegraphed, recoverable unrest event.

### 7.4 Assignment & the staffing curve
Each building's `{required, optimal, max}`:
- below `required` → doesn't run; `required→optimal` → ~linear gains; `optimal→max` → diminishing returns.
- Drives the core "spread to optimal across many vs. max a few" decision. Assign in **Manage** (bulk) and **City** (contextual), synced. **Set-and-forget** — workers stay until the player re-optimizes.

### 7.5 Workforce Skill (specialization + experience — unified)
One labor-quality system, two dimensions, both worker-attached:
- **Specialization (qualitative):** Laborer → Artisan / Engineer / Scholar (+era types). Advanced buildings **require** specific specialists. Gained via **Education** buildings (School → University); education takes time + resources + temporarily removes the citizen from the workforce (lead-time planning).
- **Experience (quantitative):** efficiency grows from time spent **in a role** (Novice → Skilled → Veteran *(tuning)*). **Relocating a building keeps its crew and experience.** Only **re-tasking a worker to a different role** slows/decays skill (a re-training cost).

### 7.6 Threats & resilience (interaction with citizens)
Threats follow the **Threat Charter**: telegraphed, recoverable, absence-safe, solvable with built systems, player-paced intensity, rhythmic.
- **Default difficulty:** threats cause meaningful **temporary** disruption (downtime, efficiency hits, happiness dips, recovery lag) — never permanent loss. **Resilience tech measurably reduces this**, so preparedness pays off for *every* player.
- **Opt-in higher difficulty:** may allow **permanent loss of individual assets** (rebuild sink) — never a whole-city game-over, never an unrecoverable spiral.

### 7.7 Automation (late game; the anti-tedium payoff)
- **Production automation:** late tech/buildings **reduce/eliminate worker needs**, consuming **advanced resources + energy** instead — a **labor→capital sidegrade**, not a strict upgrade.
- **Management automation (QoL):** auto-assign idle workers, auto-balance to optimal, presets, logistics auto-routing.
- Net effect: complexity *falls* as the city scales; the late-game verb shifts from "assign workers" to "decide what to automate."

### 7.8 Anti-tedium guarantees
Aggregate pool · set-and-forget assignment · worker-attached skill (rearranging is free) · coarse specialization types · happiness as one high-impact lever · education as a pipeline you set · bulk tools/presets · automation sheds labor at scale · organic growth (no per-citizen "hire").

---

## 8. Resource Economy

### 8.1 Core principle: resources have *roles*, not just values
Every resource is defined by a distinct **behavior**, not just an icon — this is the anti-"another currency" spine.

| Tier | Source | Defining behavior |
|---|---|---|
| **Primary** | Gathered from nodes | Bulky, flow-limited; meant to flow into refineries, not hoard |
| **Secondary** | Refined (1 building + labor) | Storage-dense; refining = storage compression |
| **Advanced** | Manufactured (multi-input) | Logistics-hungry; gate eras |
| **Luxury** | Produced to be consumed | Pure sink (never a build cost); the "soft economy" |
| **Special** | Various | Each breaks the normal rules |

### 8.2 Concrete resource set (expands per era; values/ratios are *tuning*)
- **Primary:** Wood, Stone, Grain (also the survival Food staple), Ore, (later) Coal/Water/Oil.
- **Secondary:** Planks, Bricks, Flour, Metal, **Tools** (soft gate for many buildings).
- **Advanced:** Machines, Components, Construction Material, **Energy/Power**.
- **Luxury:** Bread, Cloth, Furniture, Pottery (+ later Electronics, Entertainment).
- **Special:**
  - **Research Points (RP):** flow-only, not stockpiled; produced by research buildings consuming **labor + a refined good**; spent immediately on tech. (Research competes with growth.)
  - **Citizens / Labor:** the living meta-resource (§7).
  - **Land / Lots:** finite, expandable at escalating cost.
  - **Happiness:** derived (§7.3).
  - **Energy/Power:** throughput, near-unstorable; **distributed over the logistics network** (one flow system, §9.4).
  - **Gold:** **no universal currency** — the economy is **physical goods only**; Gold appears only in the future Trade system as a narrow sink/source.

### 8.3 Production chains
Inputs combine in **non-round ratios** (e.g. 3:1, 2+1:1) so allocation is a real puzzle, and chains **branch and reconverge** (one resource feeds several) so touching one perturbs the web. Example:
```
Wood ─3:1─► Planks ─┐
                    ├─(2 Planks + 1 Metal):1─► Tools ─► Machines
Ore  ─2:1─► Metal ──┘
Grain ─(eaten raw)─► survival floor   ;   Grain ─2:1─► Flour ─► Bread ─► happiness/growth
```
Later eras add **alternate recipes (sidegrades)** for the same output (different input profile/footprint/threat exposure).

### 8.4 Resource sinks (every resource needs a *scaling* sink)
Production chains · **building upkeep** · **citizen consumption (food + luxuries)** · land expansion · research · construction/upgrades · resilience/repairs/rebuild · (future) trade/prestige. **Cornerstone:** upkeep + consumption are *continuous, scaling* sinks, so doubling production does **not** double net surplus — this structurally prevents runaway hoarding without capping numbers.

### 8.5 Storage
Per-resource **caps** (exceeding wastes production); **storage costs land** (warehouses); primaries bulky / refined dense (so **refining = storage compression**); Energy/Happiness don't store (real-time balance); reserves double as threat insurance.

### 8.6 Logistics (welds economy to space) — see §9.4.

### 8.7 Food → Population model
- Population consumes **Grain (survival)** continuously and **luxuries (thriving)**.
- Adequate food sustains; surplus luxuries → happiness → **growth above baseline** (to housing cap).
- Food shortage → **gradual emigration to a housing-derived floor** + happiness dip; **recoverable** (restore food → regrow). Offline decline is gentle and bounded (§14).

### 8.8 Production scaling
Multiple competing axes, each with a brake: more buildings (escalating cost) · more workers (diminishing) · upgrades · adjacency/districts · happiness (banded) · tech · automation. **Key lever:** make **quantity expensive** (geometric cost, e.g. ~1.15×/copy *(tuning)*) and **efficiency cheap**, teaching optimize-over-accumulate — but keep quantity *viable and satisfying* (don't over-suppress mass-building).

---

## 9. City Building

### 9.1 Design thesis: density must cost something
A player who crams the map **MUST** end up worse than one who arranges thoughtfully. Four pressures enforce this: negative adjacency (§6.3), diminishing returns (§6.3–6.4), terrain scarcity (§9.2), logistics strain (§9.4).

### 9.2 The grid & terrain
- **Square grid, orthogonal adjacency** (4 neighbors; diagonals weaker). Chosen for legibility and fit with rectangular footprints/roads/districts.
- Map = lots over **terrain types** (Plains, Forest, Rock, Mountain, Fertile, Water, + biomes). **Resource nodes** sit on terrain with **finite simultaneous slots**, making prime spots scarce and **each map a unique puzzle**.

### 9.3 Placement
Drag from inventory → **live bonus preview** ghost → drop. Select placed building → Move / Remove / Assign / Upgrade. **Relocation is free/cheap and non-destructive**; **blueprint/planning mode** lets players lay out ghosts before committing resources.

### 9.4 Roads, warehouses, logistics & transport
- **Adjacent buildings trade free.** Non-adjacent buildings must be **road-connected to a warehouse** (storage **+** distribution hub) to exchange goods; disconnected = efficiency penalty (never failure).
- **Roads** occupy cheap connective space (not full lots), free to reroute. **No vehicle micromanagement** — it's a layout puzzle, read via the logistics overlay.
- **One unified flow system:** later **energy flows over the same network** as goods (same capacity/congestion model).
- **Era-staggered tiers:** Village = adjacency only → Town = roads + warehouses → Early Industrial = goods route-capacity (congestion) → Late Industrial = power on the grid → Modern+ = conveyors/transit/automation. (Two throughput constraints are never introduced at once.)

### 9.5 Housing (spatial)
Provides population capacity (and the food-shortage floor); density tiers (Tent→House→Apartment→Tower) trade land for capacity; happiness is **spatial** (services-near/nuisance-far); a **soft, optional commute bonus** rewards integrated neighborhoods without micromanagement.

---

## 10. Technology Tree

### 10.1 Structure
A **DAG** organized into **five branches × six era tiers**. Branches reveal their next tier only at the matching era (the tree unfolds with progression). Most nodes have 1–2 prereqs and several children → always multiple valid picks (non-linear).

### 10.2 RP economy
RP is a **flow spent immediately** (§8.2). Node cost rises by tier; nodes are era-gated. Later eras add **tiered RP** (advanced research needs higher specialists). **RP scarcity is the soft-branching engine** — you can't afford everything now, so prioritization order defines your run.

### 10.3 The five branches (each = a playstyle)
| Branch | Playstyle | Sample nodes |
|---|---|---|
| 🏭 **Industry** | Industrialist (dense, automated) | Blast Furnace, Assembly Lines, Mass Production |
| 🏘️ **Society** | Populist (happy, fast-growing pop) | Apartments, Markets, Schooling, Healthcare |
| 🚚 **Logistics** | Logistician (wide, connected) | Warehouse Networks, Paved Roads, Rail, Hubs |
| 🔬 **Science** | Scientist (tech-rush) | Universities, Research Methods, Lab Automation |
| 🛡️ **Resilience** | Survivalist (robust) | Granaries, Early Warning, Reinforced Structures, Rapid Repair |

Branches are **viable specializations** (not flavor): the advancement gate (§11.2) lets specialists progress via their lane, and keystones (§10.5) make runs genuinely diverge.

### 10.4 Node types (weighted to *qualitative* unlocks)
Building unlock · production improvement (favor **new recipes/sidegrades** over flat %) · QoL feature · automation · **new mechanic (keystone)**. **Rule:** a flat multiplier MUST be paired with a qualitative change — no walls of "+10%."

### 10.5 Keystone forks (build identity)
**Mutually-exclusive-per-run** forks, ~one per branch per era from Town onward, each **branch-defining** (changes how that branch's whole system behaves). **Both sides are sidegrades** (no "wrong" pick). **Re-choosable via prestige** (and optionally a steep mid-run respec). Examples: Automation ⟷ Artisan; Sprawl ⟷ Density; Self-Reliance ⟷ Trade; Hardened ⟷ Adaptive; Generalist ⟷ Specialist workforce.

### 10.6 Cross-branch synergies
The most powerful nodes need prereqs from **two branches** (e.g. Industry+Logistics → Automated Factories), so the optimal path is a personalized blend.

### 10.7 UI
A **node-graph view** reachable from Build, architected to graduate into its own window. Branches as lanes, era tiers as columns, full on-hover detail (cost/prereqs/exact effect).

---

## 11. Progression

### 11.1 Philosophy
**One new headline mechanic per era**, not a multiplier. Advancing re-opens the optimization of the city you already built. The binding constraint shifts each era (§4.4).

### 11.2 The Advancement Gate (core + any-N)
Advancing is **global** and gated by an **Advancement Project** (a one-time build) requiring:
- **Required core (small, universal):** the era's prerequisite Advancement tech + a one-time resource basket.
- **PLUS any N of M secondary conditions** (player's choice), each satisfiable by a different branch (population / production rate / connectivity / tech-depth / stability).

This prevents one-track grinding **and** keeps specialization viable. The project panel shows a live checklist; completion is a celebratory milestone with a visible city aesthetic evolution. **Advancing never invalidates the existing city.**

### 11.3 The six eras
| Era | Headline mechanic (new verb) | Binding constraint | Pacing |
|---|---|---|---|
| **1. Primitive Settlement** | Automation of gathering (manual→idle); placement matters from minute one | raw throughput | ~20–40 min |
| **2. Village** | Citizens, Housing & Happiness; adjacency + nuisance puzzle | labor | ~2 h |
| **3. Town** | Production Chains + Roads/Warehouses + Districts | refined throughput + land | ~2–3 h |
| **4. Industrial City** | Energy & Logistics Capacity; specialization; threats sharpen | logistics + energy | ~3 h |
| **5. Modern City** | Services, Quality-of-Life & Automation onset | balance & stability | ~3 h |
| **6. Technological Civilization** | Mastery: Wonders, full Automation, **Prestige gateway** | grand efficiency | open tail |

**Total first arc ~10–20 h.** Complexity rises to Industrial, then **falls** as Modern's automation arrives (a designed exhale). Threats scale with eras (gentle → sharp/opt-in-lethal).

> **v1 vertical slice ships Eras 1–3** (§19).

---

## 12. User Interface

### 12.1 Principles
**One persistent HUD frame + three swappable canvases.** Shared grammar: **Select → inspect → act.** **Progressive disclosure** is the answer to minimalism-vs-legibility: clean default views, rich detail on demand (hover/select/overlay). Color = information (green surplus / amber caution / red deficit), used sparingly. **Deep cross-window links** (jump-to-building, jump-to-prereq) stop the windows feeling siloed.

### 12.2 Build window
Catalog (category rail + card grid + detail panel). Cards show affordability state; locked items visible-but-dimmed with prereqs. Detail panel shows inputs/outputs, **workers required**, **footprint**, **adjacency hints**, and a **net production-delta preview** before buying. Buy button reads **"Buy → Inventory."** QoL: affordable-only filter, search, compare, favorites, optional "Buy & Place."

### 12.3 Manage window
Economic control room. **Resource ledger** (amount, storage bar, net ±/s, **time-to-full/empty**). **Workforce panel** (assigned/idle/happiness). **Building assignment list** (current/required workers, efficiency %, inline −/+). **Contribution breakdown popover** on tapping a resource (the literal "trace any number to its cause"). Sort/filter to bottlenecks; one-tap rebalance suggestion; jump-to-building. *Highest data-density screen → aggressive progressive disclosure.*

### 12.4 City window
The map is the UI; chrome edge-docked. **Inventory tray** (drag to place). **Placement ghost with live bonus preview.** **Overlay toggles** (None / Adjacency / Logistics / Happiness) instead of permanent labels. Selected-building panel (Move/Remove/Assign/Upgrade). Expand-land; Undo/redo; blueprint mode; pan/zoom.

### 12.5 Cross-cutting UI
Persistent **threat indicator** (single source of truth) + contextual echoes (affected buildings glow). **"Welcome Back" return summary** (§14). **Progressive window reveal** during onboarding (City + gather first → Build → Manage). Empty-state and district-complete feedback.

---

## 13. Save System

### 13.1 State model (layered by lifetime)
```
MetaState   // persists across prestige & everything: unlocks, meta-currency [reserved],
            //   achievements, settings, lifetime stats
  └ WorldState        // the current world (a container; holds 1 city now, many later)
      └ CityState     // the current run: map(seed), resources, buildings, era — reset on prestige
          └ EntityState  // per building / per worker-pool
```

### 13.2 Requirements
- **Format:** JSON, with a top-level **`schemaVersion`**. **Forward-compatible:** loaders **MUST** ignore unknown fields and default missing ones; a migration step handles breaking changes.
- **Reserve optional slots now** (unused): `metaCurrency`, `seasonState`, `weatherState`, `questLog` — so future features need **no migration**.
- **Deterministic-sim leverage:** a save = serialized state + RNG seed + sim tick. (The deterministic headless sim, §20, makes saves compact and replayable.)
- **Storage (web):** primary = **IndexedDB**; small settings in localStorage. **Autosave** on a cadence (e.g. every 30s and on key actions / tab blur *(tuning)*) + manual save. **Export/Import** save as a file (no accounts required for a free web game).
- **Integrity:** never lose progress on a crash → write-ahead/last-good autosave slot. Multiple named save slots.
- **(Future) cloud sync:** optional; architecture is sync-agnostic (state is a serializable blob).

### 13.3 What lives where (reference)
- **Meta:** achievements, settings, lifetime stats, (future) prestige meta-currency & meta-tree.
- **City/run:** map seed + terrain, placed buildings & state, resource amounts, population & skill distribution, tech unlocked, era, active threats, RNG state.

---

## 14. Offline Progression

### 14.1 Model: capped catch-up buffer (not the main engine)
Active play drives progress; **offline is a meaningful but capped trickle** so returning players are rewarded, never able to AFK to victory.

- On load: compute `elapsed = now − lastSaved`, **clamp to a cap** (e.g. configurable, ~8–12h worth *(tuning)* — the cap is the single most important pacing lever).
- **Simulate forward** the clamped elapsed time using the **same deterministic sim** (coarser tick granularity allowed for performance) — no separate "offline math" to drift out of sync.
- **Threats are absence-safe:** they pause/wait/decay gracefully offline; a crisis never resolves *against* the player while away.
- **Food/population offline:** shortfall drifts population toward the floor **gently and within bounds** (the cap guarantees a recoverable dip, never a gutted city).

### 14.2 "Welcome Back" summary
On return, show a lightweight summary: time away, resources gained, population change, any threat that passed, and any situation needing attention. Frames absence as a **gift**, never a punishment.

---

## 15. Future Expansion (post-1.0)

These are **not** built in v1; the architecture (§20) ensures each is **additive** (new data, components, subscribers, or modifiers — never a core rewrite). Readiness map:

| Feature | Carried by | Reserved/done now |
|---|---|---|
| **Prestige** (§15.1) | Layered state + headless sim + stats | meta-currency slot; meta-contribution signal |
| **Weather** | Global-system + modifier stack + clock | threat framework fits; `weatherState` slot |
| **Seasons** | Clock (time-of-year) + modifier stack | `seasonState` slot |
| **Disasters** | Global-system + `Damageable` component | same as threats; entities support damage |
| **Quests** | Event-bus subscriber + stats | Optimization Contracts (§16.5) are the seed |
| **Decorations** | Data-driven + `ServiceAura` | ship as building defs |
| **Trade routes** | Global-system + `TradePartner` + Gold slot | goods transactions via common interface |
| **Multiple cities** | Per-instance sim + `WorldState` | no global singletons |
| **Biome generation** | Data-driven terrain + seeded generator | map = generated data from a seed |
| **Mod support** | Data-driven registry + event-bus API | content is data + string IDs |

### 15.1 Prestige (first-pass design — to be finalized before it's built)
The capstone replay loop everything scaffolds. **First-pass intent** (not yet finalized — see §18):
- **Trigger:** available from Era 6; fully optional.
- **On prestige:** bank a **meta-currency** proportional to the run's **City Rating + achievements + difficulty/threat level** (the "meta-contribution" signal already emitted, §16.6). Clear `CityState`; keep `MetaState`.
- **Spend meta-currency** on a **meta-tree** of permanent, *gentle* bonuses + unlocks (new biomes, run-mutators, keystone re-choices).
- **Run modifiers** reuse the challenge/run-modifier architecture (§16.4).
- Must obey the calm pillars: prestige is a *fresh interesting run*, never a grind-gate or a power-creep treadmill that trivializes the base game.

---

## 16. Balancing Philosophy

### 16.1 Principles
1. **No dominant resource or strategy.** Each tier has a distinct demand profile; each scaling axis hits a different brake. Continuously verify no single line strictly wins.
2. **Tune for "perpetually almost balanced."** The player is always *slightly short of one rotating thing* — never fully starved or fully sated. Surplus is always convertible toward the bottleneck.
3. **Brakes are the balance knobs.** Balance by tuning sinks/brakes (upkeep, consumption, ratios, cost curves, diminishing returns), not by nerfing outputs.
4. **Legible math.** Every rate is traceable (modifier stack, §20); no hidden multipliers. Difficulty comes from interesting interactions, never obscured numbers.
5. **Numbers grow, meaning doesn't inflate.** Every era pairs any multiplier with a qualitative change.
6. **Calm-safe by construction.** No sink may create an unrecoverable spiral or punish absence (default mode). Opt-in permanent-loss difficulty is the single player-chosen exception and never causes a whole-city game-over.

### 16.2 The shifting binding constraint
The primary anti-"bigger numbers" tool (§4.4): tune so the binding constraint migrates raw→labor→throughput/land→logistics/energy→stability across eras.

### 16.3 Cost curves
Building copy cost geometric (~1.15× *(tuning)*); per-building output ~flat → pushes efficiency over quantity, but keep quantity viable and satisfying (avoid over-suppression — review F12 watch-item).

### 16.4 Happiness (de-fanged)
Growth-primary, efficiency banded & capped, loop damped (§7.3) — verify no runaway/spiral.

### 16.5 Optimization Contracts & City Rating
- **City Rating** = weighted **Efficiency + Happiness + Resilience** (traceable; *elegance cut* to avoid penalizing sprawl). The calm single-player "high score."
- **Optimization Contracts:** optional game-suggested goals (e.g. "50 Tools/min," "200 pop at 90% happiness") with token rewards; ignorable.

### 16.6 Meta-contribution signal
Every engagement system emits an abstract "meta-contribution" value (from rating/achievements/difficulty) into the stats backbone now — **unused**, but the exact input future prestige converts to meta-currency.

---

## 17. Risks

| ID | Risk | Sev. | Mitigation | Status |
|---|---|---|---|---|
| R1 | **Two layers don't reinforce** (economy + space feel bolted together) | High | Economy *routes through* space (adjacency/logistics); shared feedback loop | Mitigated in design (§9.4) |
| R2 | **"Calm" reads as boring** | Med | Three pulls: opportunity-cost tension, discovery cadence, telegraphed-threat rhythm | Mitigated; verify in prototype |
| R2b | **Threats break calm / chase off cozy audience** | High | Threat Charter (§7.6); peaceful mode; treat "felt punished" as P0 | Mitigated; playtest-gated |
| R3 | **Optimization becomes a solved script** (dominant strategy) | High | Shifting binding constraint; competing brakes; happiness de-fanged (§16.4) | Mitigated; balancing-gated |
| R4 | **Minimalism vs. legibility** | Med | Progressive disclosure; overlays; contribution breakdowns | Mitigated (§12) |
| R5 | **Micromanagement creep** | High | Aggregate pool; set-and-forget; automation as progression reward | Mitigated (§7.8) |
| R6 | **Scope** (many interlocking systems) | High | Vertical-slice v1 (Eras 1–3); additive architecture | Mitigated by roadmap (§19) |
| R7 | **Intra-era repetition** (within a ~2–3h era) | Med | Multiple bottleneck types + Optimization Contracts per era | Watch (review F10) |
| R8 | **Quantity-suppression frustrates mass-buyers** | Low | Keep quantity viable; efficiency *better* not *mandatory* | Watch (review F12) |
| R9 | **No-revenue sustainability** (free, non-monetized) | Med | Accept as passion/portfolio scope; keep build lean; community/mods for longevity | Accepted |
| R10 | **Web performance at large city scale** | Med | Deterministic headless sim, data-oriented updates, coarse offline ticks; profile early | Watch; architecture-supported |

---

## 18. Open Questions

**Resolved (recorded for reference):** genre identity (cozy optimization, active-first) · platform/model (free, non-monetized, web) · engine (TS/HTML5) · art (2D flat/vector) · v1 scope (Eras 1–3) · currency (physical goods only) · threat consequences (recoverable default, opt-in permanent loss) · food→population (decline to housing floor) · pacing (capped offline, ~10–20h arc) · grid (square) · keystone hardness (per-run + prestige respec) · City Rating elegance (cut) · veterancy (worker-attached) · happiness (de-fanged) · advancement gate (core + any-N) · labor systems (unified) · energy (on logistics network).

**Still open (tuning/scope — not blocking v1):**
1. **Numeric balancing values** — all `(tuning)` figures (ratios, cost curves, staffing curves, offline cap, adjacency magnitudes). Resolve via prototype + playtest.
2. **Prestige finalization** (§15.1) — what exactly persists, the meta-tree contents, the bonus curve. Defer to post-1.0.
3. **Polish watch-items (review F9–F12):** inventory friction vs. "Buy & Place" default; per-era variety quotas; whether empty space is ever genuinely optimal; quantity-suppression tuning.
4. **Working title.**
5. **Mod API surface** — when/whether to expose publicly (keep content data-driven so it's ready).
6. **Future touch/mobile build** — confirm if/when.

---

## 19. Milestone Roadmap

Build order is **subtractive-first**: prove the fun on the smallest slice, then add breadth. Each milestone has an explicit success gate; do not proceed until it's met.

### M0 — Tech Foundation (architecture seams)
**Build:** deterministic headless sim loop; data-driven content registry (string IDs); component entities; event bus; **modifier stack**; layered state + versioned save (with reserved slots); clock + spatial (square-grid) services; stats/event backbone; minimal render + one window.
**Success gate:** a building defined purely in data can be placed, produce on a tick, and round-trip through save/load deterministically.

### M1 — Core Loop Prototype ("is it fun?") — *Eras 1–2 partial*
**Build:** Loop 0 (manual gather → first extractor); Build/inventory/place flow; basic resources (Wood/Stone/Grain) + 1–2 refineries; citizens as a pool + staffing curve; happiness (growth-primary); terrain nodes + **live adjacency preview**; the three windows (minimal).
**Success gate:** internal playtesters voluntarily play >20 min and *rearrange* for optimization. **This validates R1 (layers reinforce) and R2 (calm ≠ boring). If it fails here, stop and rework — do not add content.**

### M2 — Vertical Slice (v1) — *Eras 1–3 complete*
**Build:** full Village + Town: chains, roads, warehouses, emergent districts, logistics; Workforce Skill (specialization + experience); research + a slice of all five tech branches incl. 1–2 keystones; the core+any-N advancement gate (Settlement→Village→Town); gentle threats + Granary resilience; City Rating; offline catch-up + Welcome Back; full three-window UI with progressive disclosure.
**Success gate:** a player completes Eras 1→3 in one ~4–6h sitting, hits a *shifting* binding constraint, and reports the "I made this run beautifully" feeling. Public/free web release of the slice.

### M3 — Early Access — *Eras 1–4*
**Build:** Industrial City (energy on the grid, route capacity, Engineers, sharper threats, opt-in permanent-loss difficulty); deeper tech + more keystones; achievements + statistics surfacing; challenges (run modifiers); biome/map variety.
**Success gate:** retention past the first arc; players engaging multiple tech branches across runs.

### M4 — 1.0 — *Eras 1–6*
**Build:** Modern City (services, automation onset, QoL automation) + Technological Civilization (Wonders, full automation); completeness pass on balancing; full achievement/challenge set; mod-ready content audit.
**Success gate:** the full ~10–20h arc is completable and balanced; complexity curve peaks at Industrial then falls (R5 validated).

### Post-1.0
Finalize & ship **Prestige** (§15.1); then additive future systems (§15) as data/modules: decorations, weather/seasons, disasters, quests, trade, biomes, multiple cities, public mod API.

---

## 20. Appendix: Technical Architecture & Glossary

### 20.1 Architecture principles (additive by construction)
Build features at the edges; never edit core systems to add one. Every core design must pass: **data test** (new content = data, no code), **subscriber test** (new behavior = subscribe to events), **reset test** (a run can be torn down/rebuilt cleanly).
1. **Data-driven content registry** + string IDs (buildings, resources, recipes, tech, terrain, events as data).
2. **Composition over inheritance** — component entities (Producer, Storage, Housing, ServiceAura, Workforce, Damageable, Decorative, TradePartner, PowerNode…).
3. **Deterministic headless simulation** — `nextState = simulate(state, inputs, dt)`; seeded RNG; **no `Date.now()` in the sim**; UI is a reactive view dispatching intents. (Enables offline, prestige, multi-city, testing.)
4. **Event bus** + a standard **GlobalSystem** interface (weather/seasons/disasters/quests/trade = register a module).
5. **Modifier stack** — every computed number = base ▷ ordered modifiers (adjacency, tech, happiness, weather, season, prestige, challenge). Adding a "global effect" feature is additive; doubles as the legibility breakdown.
6. **Layered state + versioned additive saves** (§13).
7. **First-class Clock & Spatial services** (shared substrate for time- and space-based features).
8. **Stats/event backbone first** — achievements, goals, challenges, prestige are all queries over one dataset.
**Guardrail:** build the *seams* now, defer the *features*; no speculative over-engineering — every pattern maps to a named future feature.

### 20.2 Glossary
- **Lot:** one grid cell.
- **Binding constraint:** the single thing currently limiting the player (it shifts over time).
- **Workforce Skill:** unified labor-quality vector (Specialization + Experience), worker-attached.
- **Advancement Project:** the one-time build that advances an era (core + any-N gate).
- **Keystone fork:** a mutually-exclusive, per-run, branch-defining tech choice (sidegrades).
- **Threat Charter:** the rules all crises obey (telegraphed, recoverable, absence-safe, solvable, player-paced, rhythmic).
- **City Rating:** the calm single-player score = Efficiency + Happiness + Resilience.
- **Meta-contribution:** the abstract signal future prestige converts to meta-currency.
- **Modifier stack:** the ordered list of effects producing any final number.

---

*End of compiled GDD v1.0. This document is the single source of truth for implementation. Rationale, alternatives considered, and the full decisions log live in the companion `GDD.md`. Update both when a major decision changes; this document is authoritative for what to build.*
