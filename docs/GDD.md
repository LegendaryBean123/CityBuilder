# Game Design Document — *Working Title: TBD*

> A minimalist **cozy optimization city-builder** — active-first, idle-friendly — about optimization, calm progression, and the quiet satisfaction of a city that runs beautifully because you understood it.
>
> *(Genre note, per review F2: this is an **active optimization builder with idle-friendly pacing**, not an idle game. "Idle" appears below only as comparison to that genre's strengths we borrow — offline catch-up and unlock cadence — never as our core identity.)*

**Document status:** Living document — built incrementally across multiple design passes.
**Last updated:** 2026-06-28
**Section coverage:** Foundation (Part 1) + Core Gameplay Loop (Part 2) + Core Windows / UI (Part 3) + Resource Economy (Part 4) + Building & City System (Part 5) + Citizen System (Part 6) + Progression & Eras (Part 7) + Technology Tree (Part 8) + Long-Term Engagement (Part 9) + Extensibility Architecture (Part 10) + Internal Design Review (Part 11). Later passes will add full UI spec, Save/Offline, Future Expansion (incl. Prestige), Risks (detailed), Open Questions, and the Milestone Roadmap.

---

## 1. Executive Summary

This game is a **minimalist cozy optimization city-builder** *(active-first, with idle-friendly pacing — see review F2)* in which the player turns an empty landscape into a thriving city through three tightly linked activities: **gathering resources, placing buildings, and assigning citizens to work them.** The fun is *active* — optimizing a living system — while the pacing respects players who step away (capped offline catch-up, §31 Q4); we do not position it as a passive idle game.

Unlike most idle games — which reduce to a single ever-growing number — this game splits progress across **two competing dimensions that the player must balance:**

1. **Economic depth** (resources, production chains, technology), and
2. **Spatial layout** (where buildings physically sit, and how they interact through adjacency, districts, and logistics).

The result is an idle game with an actual **board** — a city that is not decorative but mechanically meaningful. Numbers grow while you are away (idle/offline progression), but *optimizing* those numbers is a calm, tactile spatial puzzle you return to and tinker with. The loop deepens over time through new eras, each introducing a fresh mechanic rather than just bigger figures.

The baseline tone is **relaxing, unhurried, and clean** — but the experience is given rhythm and stakes by **periodic crises and threats** (resource shortages, environmental events, citizen unrest, and era-specific hazards). These are deliberately designed as **"weather, not war"**: telegraphed, recoverable, absence-safe, and engaging to solve — challenges that punctuate the calm and make a well-run city *feel* well-run, without ever punishing the player or introducing twitch pressure. The reward is the steady, legible sense of a system you understand, have shaped well, and can *defend* when tested.

**Why this matters:** Idle games win players with accessibility and *retention*, but most lose players to flatness — once the loop is "click bigger number," novelty dies. City builders win with depth but often lose casual players to complexity and micromanagement. A purely frictionless "cozy" game, meanwhile, risks feeling stakeless and inert. This game's thesis is that **a spatial layer layered onto an idle economy, punctuated by a rhythm of gentle-but-real threats,** gives us idle-game accessibility, city-builder depth, *and* the tension-and-release that sustains long-term excitement — with each system covering the others' weaknesses.

---

## 2. Vision Statement

> **We are building the most relaxing optimization game on the market: an idle city builder where every number that grows is something you *placed*, and every layout you perfect is something you can *feel*.**

The game should feel like tending a garden that also happens to be a spreadsheet you love — a garden that occasionally weathers a storm you're glad you prepared for. It respects the player's time (it plays while you're gone) and rewards the player's attention (it gets richer the more you engage), without ever demanding either.

Every design decision is measured against one question: **"Does this make optimization more satisfying and the city more alive, without making the game stressful, punishing, or cluttered?"** Tension is welcome; *anxiety* is not. If a mechanic adds challenge but introduces unrecoverable loss, time pressure, punishment for absence, or clutter, it is wrong for this game and must be redesigned or cut.

---

## 3. Target Audience

We are designing for **three overlapping player profiles**, in priority order:

### Primary — "The Cozy Optimizer"
Players who love the *feeling* of an efficient system and play to relax, not to compete. They enjoy Stardew Valley, Dorfromantik, Mini Motorways, Factorio-on-peaceful, and spreadsheet-y management sims. They will happily spend an hour rearranging a layout for a 4% gain because the act itself is pleasurable.
**Why primary:** They are the most loyal long-term audience for this genre, the most likely to engage with the spatial layer (our core differentiator), and the least likely to churn from "no action."

### Secondary — "The Idle-Adjacent Snacker"
Players of Cookie Clicker, A Dark Room, Melvor Idle, and mobile idle games. They like short rewarding check-in sessions, a constant trickle of unlocks, and progress that survives stepping away. *(Per review F2, we serve them honestly: this is **not** a passive idle game, so we attract them via **idle-friendly pacing** — capped offline catch-up + low-pressure, interruptible sessions — and gently teach them to enjoy the active optimization, rather than promising hands-off play we don't deliver.)*
**Why secondary:** They provide our accessibility floor and broaden reach. The game must be *welcoming* and rewarding in short sessions for them — but its core fun is active, and we do not pretend otherwise.

### Tertiary — "The Systems Tourist"
Players who enjoy learning a new system, optimizing it hard for 10–30 hours, then moving on. They care about reaching the end of the tech tree and "solving" the game.
**Why tertiary:** They drive word-of-mouth and reviews, and stress-test our depth ceiling. We accommodate them via prestige/late-game systems (designed later) but do not let their desire for complexity compromise accessibility for the primary audience.

**Platform & business model (resolved in the senior-dev review pass):** a **free, non-monetized game** built on a **web stack (TypeScript / HTML5)**, distributed on the open web (with an optional desktop wrapper later). *There is **no monetization of any kind** — no ads, no IAP, no premium tier.* This is the strongest possible guarantee of our anti-dark-pattern ethos (§70): "pull, not pressure" isn't just a design goal, it's structurally enforced because there is nothing to sell and therefore no incentive to manufacture pressure. The minimalist 2D UI keeps a future touch/mobile build open, but web-first is the target.

---

## 4. Player Experience Goals

These are the **emotional outcomes** we are engineering. Every system later in this document must serve at least one.

1. **"I made this run beautifully."** The dominant feeling. Pride in a *legible, efficient* city — not a sprawling one. Optimization, not accumulation, is the trophy.
2. **"Just one more building."** The compulsive-but-gentle pull of the next unlock, the next lot to fill, the next chain to complete. Forward motion is always visible and always close.
3. **"Oh — I could rearrange this."** Recurring small epiphanies where the player sees a better layout. The game should constantly seed these insights without nagging.
4. **"It's working even when I'm not."** The reassurance of passive progress. Coming back should feel like a gift (resources waiting) or at most a *manageable situation* (an ongoing event to resolve at your own pace) — never a punishment (an unrecoverable disaster that happened in your absence).
5. **"I saw it coming, and I handled it."** The satisfaction of *weathering a threat* with the systems you built. Crises should produce a proud "I had a plan" beat, or a constructive "next time I'll prepare" lesson — never a helpless "I lost everything" gut-punch.
6. **"I understand exactly why this happened."** Total legibility. The player should always be able to trace any number — or any crisis — to its cause. Mystery is never used as difficulty.
7. **"This is calm, with moments that matter."** The baseline is unhurried and pressure-free; threats arrive as *occasional, rhythmic punctuation* that make the calm meaningful by contrast. Anxiety is a bug; earned tension is a feature.

---

## 5. Design Pillars

These pillars are the **constitution** of the project. When two good ideas conflict, the higher pillar wins. When any feature is proposed, it must defend itself against these.

### Pillar 1 — Optimization Is the Game, Not the Chore
The core fun is making a system *better*, not bigger. Growth is the canvas; optimization is the painting.
**Why:** This is what separates us from flat idle games. If we ever make growth automatic and optimization optional, we've become Cookie Clicker. The spatial and assignment layers exist to make optimization the central, repeatable joy.

### Pillar 2 — Space Has Meaning
The city is a mechanical board, never wallpaper. Where you place a building changes what it does. Layout is a puzzle.
**Why:** This is our single biggest differentiator (Section 7). It transforms idle "numbers go up" into a tactile, replayable spatial problem and gives returning players something to *do* with their accumulated resources beyond clicking buy.

### Pillar 3 — Calm Baseline, Meaningful Stakes ("Weather, Not War")
The default state is calm: no countdowns ticking on the main loop, no twitch demands, no punishment for absence. But that calm is *punctuated* by **crises and threats** that give the game rhythm, stakes, and excitement. Threats are governed by a hard charter (below) that keeps them stimulating rather than stressful. Tension comes from **opportunity cost in calm periods and recoverable challenge during events** — never from unrecoverable loss or real-time pressure.

**The Threat Design Charter** — every crisis/threat in this game MUST be:
- **Telegraphed:** always forewarned with clear lead time. Threats are problems you see coming and prepare for, never ambushes.
- **Recoverable:** a setback, not a game-over. In the **default difficulty**, the worst outcome is lost efficiency, paused production, or a temporary penalty — nothing is permanently destroyed. **Opt-in higher difficulties** may allow *real loss of individual assets* (a building destroyed, reserves burned → a rebuild/repair sink), for players who want bigger stakes — but **even then there is never a whole-city game-over or an unrecoverable spiral.** You can always rebuild from your economy. Permanent loss is a *dial the player chooses*, never the default and never total.
- **Absence-safe:** a crisis that triggers while the player is away must *pause, decay gracefully, or wait* — returning is never punished. This protects Pillar 8 absolutely.
- **Solvable with built systems:** the player handles a threat using what they've already built and planned (reserves, redundancy, good layout, happy citizens). Crises are a *test of your optimization*, which makes good optimization feel rewarded.
- **Player-paced intensity:** frequency and severity are tunable — via difficulty/peaceful settings and via in-game choices — so the Cozy Optimizer can dial threats down and the Systems Tourist can dial them up.
- **Rhythmic, not constant:** threats are occasional punctuation (tension-and-release), never a persistent state of alarm.

**Why:** Our primary audience plays to decompress — but a fully frictionless game risks feeling stakeless and dull (see Risk 2). The answer is not "no threats" but *the right kind of threats*: ones that create the satisfying arc of preparation → challenge → resolution without betraying calm. A crisis you foresaw and weathered is one of the most rewarding feelings in management games; a crisis that ambushes and punishes you is the fastest way to lose a cozy player. The Charter is what keeps us on the right side of that line.

### Pillar 4 — Every Decision Is a Tradeoff
There should rarely be an obviously correct move. Buy vs. expand vs. hire vs. research vs. rearrange must all stay live, competing tensions.
**Why:** The moment one path dominates, the game collapses into a script the player executes mindlessly. Meaningful tension between options is what keeps optimization engaging for dozens of hours. (This pillar is the hardest to uphold and the one balancing must constantly defend.)

### Pillar 5 — Legibility Over Realism
Clarity always beats simulation fidelity. If a realistic mechanic is confusing, we cut realism. Every effect is visible and traceable.
**Why:** Optimization is only fun when you can *see* the system. Hidden math turns strategy into guessing. This also drives our minimalist visual language — clean UI isn't just aesthetic, it's a legibility requirement.

### Pillar 6 — Depth Through New Mechanics, Not Bigger Numbers
The game gets *deeper* over time (new systems per era), not merely *inflated*. Each progression tier changes how you think, not just what you can afford.
**Why:** Number inflation has a hard novelty ceiling; idle players churn when "×10 production" stops feeling different from the last "×10." Introducing a genuinely new verb every era resets engagement and rewards long-term play.

### Pillar 7 — Simple Surface, Deep Interior
Easy to start, hard to master. A new player should grasp the loop in 90 seconds; an expert should still find optimizations after 30 hours.
**Why:** This is how we serve all three audiences with one game. Complexity must be *opt-in and progressive* — revealed as the player demonstrates readiness, never dumped up front.

### Pillar 8 — Respect the Player's Time and Attention
Sessions can be 30 seconds or 3 hours and both feel complete. No mechanic should *require* constant babysitting or punish a missed check-in. This applies fully to threats: per the Pillar 3 Charter, crises are **absence-safe** — they wait, pause, or decay gracefully, never punishing a missed session.
**Why:** Idle games live or die on respecting time. Anything that forces attention (decaying resources, micromanaged workers, real-time crises) violates the relaxing fantasy and must be redesigned to be telegraphed, absence-safe, opt-in, or automatable. Threats add stakes *without* adding obligation — that distinction is the whole game.

---

## 6. Core Fantasy

> **"I am the quiet architect of a place that thrives because I understood it."**

The player is not a frantic mayor fighting disasters, nor a clicking machine. The player is a **calm planner-optimizer** who shapes an empty land into a living, self-sustaining city — and takes pride in how *elegantly* it works.

The fantasy has three felt components:

- **Creation:** "This was nothing, and I made it into a city." The blank-canvas-to-thriving-place arc is the emotional spine.
- **Mastery:** "I see how all the pieces fit, and I arranged them well." The fantasy of *understanding a system so well you can perfect it.*
- **Stewardship:** "My citizens are content, my city hums along — and when trouble comes, I'm ready for it." A caretaking fantasy with genuine stakes: not just tending in fair weather, but *protecting* what you built when a threat tests it. The pride is in a city resilient by design.

**Why this fantasy:** It's the intersection of the creative satisfaction of city builders, the mastery satisfaction of optimization games, and the comfort of idle/cozy games — now with a thread of *resilience* running through it. Weathering a foreseen crisis with a well-built city is the moment all three satisfactions fuse: you created it, you understood it well enough to prepare, and you stewarded it through. That single coherent emotional promise serves all three audiences.

---

## 7. What Makes This Game Unique

Our differentiation is **not** any single mechanic but a **combination most games in each parent genre deliberately avoid:**

### The core innovation: a spatial layer welded to an idle economy
Idle games almost never have a *meaningful board* — production is abstract and placeless. City builders have boards but are rarely *idle* (they demand active, continuous attention). We sit in the empty space between:

- **From idle games** we take: passive/offline progression, satisfying unlock cadence, low-pressure check-in play, and accessibility.
- **From city builders / placement games** we take: spatial optimization, adjacency puzzles, and the creative pride of a place you built.

The fusion creates a loop available nowhere else: **your idle numbers are generated by a physical layout you can always go back and optimize.** When a returning idle player has a stockpile of resources, the *interesting* question isn't just "what do I buy" — it's "where does it go, and what does my whole layout become as a result." That spatial question is an inexhaustible well of small, calm optimization puzzles — the thing flat idle games fundamentally lack.

### Supporting distinctives
- **Purchase ≠ placement.** Buildings go to an inventory and must be physically placed and staffed to activate. This deliberately separates the *economic* decision (can I afford it?) from the *spatial* decision (where does it serve me best?), turning every purchase into two distinct, satisfying choices instead of one.
  - *Why:* It's the structural hinge that makes the spatial layer matter. If buildings auto-activated on purchase, layout would collapse back into decoration.
- **Citizens as a scarce strategic resource**, not just a population counter. Assigning a limited workforce across buildings is a continuous optimization problem layered on top of placement.
  - *Why:* It adds a second optimization axis (who works where) that interacts with the first (what's placed where), multiplying strategic depth without adding visual clutter.
- **"Weather, not war" threat design.** Most management games make threats *punishing* (you can lose) and most cozy games make them *absent* (no stakes). We occupy a rarely-hit middle: threats that are real and exciting but governed by a strict Charter (telegraphed, recoverable, absence-safe). The distinctive feel is *"calm you can be tested in"* — stakes without anxiety. This is harder to design than either extreme, and that difficulty is part of the moat.
- **Threats route through the same two layers.** A crisis isn't a separate minigame — it stresses your *economy* (do you have reserves/redundancy?) and your *space* (is your layout resilient, are critical buildings protected/positioned well?). This makes threats deepen the core loop instead of distracting from it, and turns prior optimization into your defense.
- **Depth via era-by-era new mechanics**, so long-term players keep meeting genuinely new ideas rather than recycled number inflation. Each era also introduces era-appropriate threats, keeping the challenge curve fresh alongside the systems curve.

**One-line positioning:** *"Dorfromantik's calm and Cookie Clicker's idle progression, joined by a layout that actually matters — and the occasional storm worth weathering."*

---

## 8. Potential Risks With This Design

Identifying these now so later sections can be designed to mitigate them. (A fuller risk register comes in a later pass; these are the *foundational* risks the core concept must survive.)

### Risk 1 — The two layers don't reinforce each other (the central bet)
**The risk:** If the idle economy and the spatial layer feel like two bolted-together games rather than one, idle players ignore the board and spatial players resent the waiting. The whole thesis (Section 7) fails.
**Why it's the top risk:** It's load-bearing. Everything unique about us depends on this fusion landing.
**Early mitigation direction:** The economy must *route through* space — production rates should depend on adjacency/logistics so you literally cannot optimize numbers without touching the board. Placement and economy must share the same feedback loop, not run in parallel.

### Risk 2 — "Calm" reads as "boring"
**The risk:** Strip out all pressure and you may strip out motivation. A purely frictionless cozy game can feel inert.
**Mitigation direction (now core to the design):** Engagement is carried by *three* sources, not one — opportunity-cost tension in calm periods, the "just one more" discovery pull (Experience Goal 2), and the **rhythm of telegraphed crises** (Pillar 3) that provide tension-and-release. Adding governed threats is our primary, deliberate answer to this risk. The first prototype must validate that the threat rhythm feels *exciting* rather than either boring (too weak) or stressful (Charter violated).

### Risk 2b — Threats break the calm and chase off the cozy audience (the new central tension)
**The risk:** This is the flip side of Risk 2 and now one of our top risks. If crises are too frequent, too punishing, too ambush-y, or not absence-safe, we betray Pillars 3 and 8 and lose the Cozy Optimizer — our *primary* audience. The Charter is easy to write and hard to hold under pressure to "make it more exciting."
**Why it's critical:** We are deliberately walking a knife's edge between "stakeless" (Risk 2) and "stressful" (Risk 2b). Most games fall off one side. Holding the middle is the new core design discipline.
**Early mitigation direction:** Enforce the Threat Design Charter as a hard gate on every crisis design. Ship a **peaceful/relaxed difficulty mode** from day one so the floor is always "no scary threats." Playtest threat *feel* with cozy-audience players specifically, not just systems players. Treat any "I felt punished / ambushed / anxious" feedback as a P0 bug, not a tuning note.

### Risk 3 — Optimization becomes a solved script
**The risk:** Pillar 4 is fragile. If a dominant strategy emerges, the rich decision space collapses and the game becomes mindless busywork — the exact failure mode of flat idle games.
**Early mitigation direction:** Constraints must *compete* (space-limited vs. worker-limited vs. resource-limited at different times) so the binding constraint keeps shifting and no single strategy stays optimal. Balancing philosophy (later section) will own this.

### Risk 4 — Minimalism fights legibility
**The risk:** Pillar 5 (legibility) and the minimalist aesthetic can conflict. A clean screen that hides information makes optimization a guessing game; a fully transparent screen risks clutter. Layout-relevant info (adjacency, flows, bonuses) is especially hard to show minimally.
**Early mitigation direction:** Treat information as *layered and on-demand* (clean default view, rich detail on hover/select/overlay) rather than choosing between clean and informative.

### Risk 5 — Micromanagement creep
**The risk:** Citizen assignment + placement + production chains can quietly become tedious busywork at scale, violating Pillars 3 and 8. The very depth that makes us special can make us exhausting.
**Early mitigation direction:** Plan automation and bulk-management tools as *progression rewards* from the start (a later-era mechanic), so the game sheds micromanagement exactly as it grows — turning a risk into a progression beat.

### Risk 6 — Scope
**The risk:** Two interlocking deep systems (economy + space) plus era-based mechanic introductions is a large build for an indie team. The future-systems wishlist makes it worse.
**Early mitigation direction:** This is why we're building the GDD incrementally and why the architecture must keep future systems *additive*. The Milestone Roadmap (later) will define a genuinely minimal vertical slice that proves Risks 1 and 2 before any breadth is built.

---

# Part 2 — Core Gameplay Loop

## 9. Loop Design Philosophy: An Engine, Not a Chain

The loop as originally written is a **linear chain**:

> Gather → Purchase → Inventory → Place → Assign → Produce → Unlock → Expand → Optimize → Repeat

A chain is a *checklist*. You do step 1, then 2, then 3, and the only thing that changes on each lap is the size of the numbers. This is the exact structure that makes idle games go stale, and it quietly contradicts four of our pillars (1: optimization is the game; 4: every decision a tradeoff; 6: depth not inflation).

We reframe the loop as an **engine the player tunes**: several *interlocking sub-loops* running at once, each feeding the others, each with a **brake** (negative feedback) that keeps it from running away. The player's real activity is not "advance the chain" — it's **deciding, every cycle, where to apply the marginal resource** among competing investments that each have an opportunity cost. That decision *is* the game (Pillar 1).

Three properties turn the chain into an engine:

1. **Nesting** — loops run at different timescales (seconds, minutes, sessions, eras) and feed each other, so there's always something resolving and something to plan.
2. **Brakes** — every productive loop has a limiter (storage caps, upkeep, happiness, space, diminishing returns) so growth is never free and choices stay meaningful.
3. **A shifting binding constraint** — *what's stopping you* changes over time (resources → space → labor → logistics → stability). This is our #1 defense against "bigger numbers" (see §15).

---

## 10. Weaknesses in the Original Loop

Identified honestly, because each one drives a fix below.

| # | Weakness | Why it hurts | Fix (section) |
|---|---|---|---|
| W1 | **It's linear, not cyclical-with-feedback.** Each step feeds only the next, nothing feeds back. | No compounding tension; reads as a to-do list. | Nested feedback loops (§11–12) |
| W2 | **"Gather Resources" is undefined** — by what action? This is the cold-start problem. | The first 60 seconds decide retention; "gather" hand-waves it. | Active-gather bootstrap (§13, "Loop 0") |
| W3 | **It terminates in "Unlock Better Buildings."** Better = bigger by default. | Straight road to number inflation. | Sidegrades + chains + new verbs (§15) |
| W4 | **No visible tradeoffs.** Every step is "and also do this," never "this *or* that." | Violates Pillar 4; optimal play becomes a script. | Marginal-investment decision (§11) |
| W5 | **"Optimize" is a single step at the end.** | Optimization is our *core fun* (Pillar 1) — it can't be one box you visit last. | Optimization woven into every loop (§11, §13) |
| W6 | **No brakes.** Nothing limits growth, so more is always strictly better. | Removes all decision tension; engine runs away. | Negative feedback loops (§12) |
| W7 | **Citizens are a one-time "Assign" step.** Where do they come from? What re-opens the decision? | Wastes our second optimization axis; population should be a loop. | Population loop (§11–12) |
| W8 | **Threats (Pillar 3) have no place in the loop.** | The "weather, not war" rhythm we just designed is absent. | Resilience loop (§11–12, §14) |
| W9 | **Space is a step ("Expand"), not a pressure.** | Our key differentiator is passive; layout should constantly push back. | Space as a standing constraint (§12, §15) |
| W10 | **One timescale.** No distinction between a 30-second action and an hours-long arc. | Sessions feel samey; no long-term shape. | Three explicit loops (§13–14) |

---

## 11. The Improved High-Level Loop

At the center is a single recurring **decision**, surrounded by sub-loops that feed it and feed off it.

```
                        ┌─────────────────────────────────────────┐
                        │   THE MARGINAL-INVESTMENT DECISION        │
                        │   "What do I do with what I just earned?" │
                        │                                           │
                        │   Buy ─ Place ─ Hire ─ Research ─         │
                        │   Rearrange ─ Reserve ─ Expand            │
                        │   (each has an opportunity cost)          │
                        └───────────────▲───────────┬──────────────┘
                                        │           │
                 feeds the decision ────┘           └──── decision feeds the loops
                                        │           │
   ┌────────────────┬──────────────────┴───┬───────┴────────────┬───────────────────┐
   │                │                       │                    │                   │
┌──┴───────┐  ┌─────┴──────┐        ┌───────┴──────┐     ┌───────┴──────┐    ┌───────┴──────┐
│PRODUCTION│  │ POPULATION │        │   SPATIAL    │     │   RESEARCH   │    │  RESILIENCE  │
│   loop   │  │    loop    │        │     loop     │     │     loop     │    │     loop     │
│          │  │            │        │              │     │              │    │              │
│ produce →│  │ grow pop → │        │ place/move → │     │ spend RP →   │    │ threat warns→│
│ invest → │  │ assign  →  │        │ observe      │     │ unlock verb →│    │ prepare    → │
│ produce  │  │ house   →  │        │ synergies →  │     │ reshapes     │    │ weather    → │
│ more     │  │ grow more  │        │ rearrange    │     │ other loops  │    │ recover/learn│
│          │  │            │        │              │     │              │    │              │
│ brake:   │  │ brake:     │        │ brake:       │     │ brake:       │    │ brake:       │
│ storage, │  │ happiness, │        │ finite land, │     │ RP scarcity, │    │ scales with  │
│ upkeep   │  │ housing cap│        │ dim. returns │     │ prereq gates │    │ city size    │
└──────────┘  └────────────┘        └──────────────┘     └──────────────┘    └──────────────┘
```

**How to read it:** Every sub-loop *produces something the central decision spends* and *consumes something the decision allocates*. The player is never "on step 6 of 10"; they are always looking across all five sub-loops and asking *"where is my marginal resource worth the most right now?"* — and the answer changes constantly because the brakes and the binding constraint move (§15).

The five sub-loops:

1. **Production loop (economy).** Buildings convert inputs to outputs; outputs are reinvested into more/better production. *Brake:* storage caps and upkeep/consumption mean raw stockpiling is wasteful — you must keep resources *flowing*, which pushes you toward chains and balance, not hoarding.
2. **Population loop (labor).** Housing and happiness grow your citizen pool; citizens are assigned as scarce labor; staffing production unlocks the prosperity that funds more housing. *Brake:* happiness falls with overcrowding/under-service, and housing competes with production for land — so population is never free.
3. **Spatial loop (the differentiator).** You place and move buildings; placement creates adjacency/district/logistics effects; observing those effects invites rearrangement for synergy. *Brake:* land is finite and adjacency bonuses have diminishing returns, so the board is a true optimization puzzle, not a sandbox.
4. **Research loop (depth injector).** Production yields Research Points; spending them unlocks **new verbs and mechanics** (not just bigger multipliers) that *reshape the other four loops*. This is the loop that makes the game deeper rather than larger (Pillar 6).
5. **Resilience loop (stakes).** Telegraphed threats (Pillar 3 Charter) periodically test the city; you prepare with reserves/redundancy/layout, weather the event, and recover — converting prior optimization into defense. *Brake:* threat pressure scales with city size, so growth raises the stakes, keeping late game tense without raising twitch demands.

**The fixed weakness W4/W5 in one sentence:** because all five loops compete for the same marginal resource and the same finite land/labor, *optimization is no longer a step — it's the connective tissue of every cycle.*

---

## 12. The Feedback Loop Map (and why the brakes matter)

Engagement comes from the interplay of **positive feedback** (compounding growth — the dopamine) and **negative feedback** (brakes — the meaningful decisions). A loop with only positive feedback runs away into "bigger numbers"; a loop with only negative feedback stagnates. We pair them deliberately.

**Positive (reinforcing) loops — the "engine":**
- `Production → reinvest → more production` (core engine)
- `Population → labor → prosperity → more housing → more population`
- `Good layout → synergy bonuses → faster production → afford more buildings → more layout to optimize`
- `Research → new verbs → new optimization opportunities → more production → more Research`

**Negative (balancing) loops — the "brakes" that create decisions:**
- `More buildings → more upkeep/consumption → pressure to balance inputs, not just maximize one output`
- `Bigger population → lower happiness if services/housing lag → must invest in living quality, not only production`
- `More placement → land scarcity + diminishing adjacency returns → expansion and rearrangement become real tradeoffs`
- `Bigger city → bigger threats → must spend on resilience instead of pure growth`
- `Higher production → storage caps hit → must build storage (costs land) or convert raw → refined (chains)`

**Why this is the heart of the design:** every brake converts a "free more" into a "this *or* that." Storage caps make you choose between more storage or more chains. Happiness makes you choose between more workers or happier ones. Land scarcity makes you choose between expanding, densifying, or rearranging. **The brakes are not friction to minimize — they are where Pillar 4 lives.** When we balance the game later, tuning the brakes *is* tuning the fun.

**Cross-loop couplings (what makes it a system, not five separate games — mitigates foundational Risk 1):**
- Land is shared by production, housing, storage, and resilience → every spatial choice is a four-way tradeoff.
- Citizens are shared by every staffed building → every assignment is an opportunity cost against every other building.
- Resources flow through chains → optimizing one resource ripples up and down its chain.
- Threats stress whichever loop is weakest → they audit your whole system, not one stat.

---

## 13. Minute-to-Minute Loop (the heartbeat, ~10s–5min)

This is what the player actually *does* in a sitting. The atomic unit is a **bottleneck-resolution micro-loop**:

```
  ┌─► OBSERVE ──► SPOT a bottleneck / opportunity ──► DECIDE ──► ACT ──► WATCH it resolve ─┐
  │   (glance at   ("Stone is capping out" /          (one of    (buy/    (number moves,    │
  │   the city &    "this lot would synergize" /        the 7      place/   building       │
  │   the meters)   "happiness dipping")                verbs)     hire…)   animates)        │
  └──────────────────────────────────────────────────────────────────────────────────────┘
```

**Loop 0 — the cold-start (fixes W2).** Before any buildings exist, the player **actively gathers** the first resources by tapping a node (A-Dark-Room / Cookie-Clicker style). This solves the "by what action?" gap, teaches cause-and-effect in seconds, and creates a satisfying early arc: *"I'm doing this by hand"* → build the first producer → *"it does it for me now."* The transition from manual to automated gathering is the first hit of the core fantasy and should land within ~60 seconds.

**A typical 2-minute session beat:**
1. **Glance** (3s): production rates, what's capped, what's idle, any threat warning.
2. **Spot** the binding constraint right now — e.g. "I have 4 idle citizens and a half-built district."
3. **Decide** among the seven verbs — assign the idle citizens? buy a producer for them? rearrange for an adjacency bonus first? hold resources for the incoming storm?
4. **Act** — one or two clicks.
5. **Watch** the feedback: a meter climbs, a building animates, citizens walk to work. *Legibility (Pillar 5) makes this step the reward.*
6. Repeat, or close the game and let it idle.

**Design rules for the heartbeat:**
- **Always a visible next bottleneck.** The UI should surface "what's limiting you" so the player never stares at a screen wondering what to do (serves Experience Goal 2).
- **Every action resolves visibly and quickly.** No action should feel like it vanished into a spreadsheet (Pillar 5).
- **Sessions are interruptible at any point.** Close after Loop 0 or after an hour; both feel complete (Pillar 8).
- **Optimization is available but never mandatory minute-to-minute.** A casual player resolves bottlenecks; an optimizer hunts adjacency gains. Same loop, two depths (Pillar 7).

---

## 14. Long-Term Progression Loop (the arc, hours → eras)

The macro loop is **era progression**, where each era resolves the current binding constraint and then introduces a *new mechanic that creates a new constraint* — so the game keeps changing shape, not just scale.

```
  ENTER ERA ──► new mechanic + new resources/threats unlock
      │
      ▼
  EXPLORE the new verb (research loop drives this)
      │
      ▼
  RE-OPTIMIZE the whole city around the new mechanic   ◄── the meaty part; this is where
      │         (old layout is now suboptimal)              dozens of hours come from
      ▼
  HIT the new binding constraint (the era's "wall")
      │
      ▼
  RESEARCH + RESTRUCTURE to break through ──► ENTER NEXT ERA
      │
      └──► (eventually) PRESTIGE: reset with a permanent meta-bonus + new modifiers  [future]
```

**Per-era cadence (each era = one new way to think):**
- **Primitive Settlement** — *manual gather → automation.* Core loop taught. Constraint: raw resource throughput.
- **Village** — introduces **citizens & happiness.** Constraint shifts to *labor*. The board starts mattering (housing vs. production land).
- **Town** — introduces **production chains & adjacency districts.** Constraint shifts to *layout/logistics*. The spatial loop becomes central.
- **Industrial City** — introduces **logistics/transport & upkeep.** Constraint shifts to *flow & balance*; threats intensify (resource crises, unrest).
- **Modern City** — introduces **services, specialization & advanced threats.** Constraint shifts to *stability & quality of life*.
- **Advanced Civilization** — introduces **automation** (sheds accumulated micromanagement — see Risk 5) and end-game optimization. Constraint shifts to *grand-scale efficiency*, then to **prestige** (future).

**Why era-gated mechanics (not just unlocks):** a new *number* is exciting once; a new *verb* re-opens the entire optimization space. When chains arrive, your whole layout is suddenly suboptimal and there's a fresh puzzle to solve with everything you own. That "re-optimize the city you already built" moment is the long-term loop's main source of hours, and it's only possible because mechanics — not multipliers — gate progress (Pillar 6).

**Session rhythm across the arc:** early sessions are active (Loop 0, fast unlocks, frequent decisions); mid sessions become planning-heavy (layout puzzles, chain balancing); late sessions become *steering* (automation handles the busywork, the player makes high-level strategic and resilience calls). The *texture* of play changes era to era, not just the magnitude — which is what keeps a 40-hour playthrough from feeling like one 2-hour session repeated.

---

## 15. How Depth Grows Over Time (the anti-"bigger numbers" doctrine)

Five mechanisms, ranked by importance, ensure the game deepens instead of inflates:

1. **The shifting binding constraint (primary).** At any moment *one thing* is limiting you — early it's raw resources, then land, then labor, then logistics, then stability. Because the constraint moves, the optimal strategy moves with it, so there's never one dominant script (directly mitigates Risk 3). The player is always solving a *different* problem, not a bigger version of the same one.
2. **Qualitative resources via chains, not quantitative piles.** `Wood → Planks → Tools → Machines` means progress unlocks *new kinds* of things to optimize (new chains, new bottlenecks, new adjacency relationships), not just larger heaps of one resource. A new resource is a new puzzle; a bigger pile is not.
3. **New verbs per era (Pillar 6).** Each era adds an action you didn't have — assign, chain, route, specialize, automate. Verbs compound: later optimization combines all of them, so the decision space widens over time instead of flattening.
4. **Sidegrades over upgrades where possible.** Many "better buildings" are *different*, not strictly superior — a building that produces more but needs more workers, or trades output for resilience. This keeps the buy decision a genuine tradeoff (Pillar 4) rather than an obvious yes.
5. **Threats turn growth into a resilience problem.** Because threat pressure scales with size (§12 brake), getting bigger isn't pure upside — it raises stakes and forces investment in robustness. Growth stays *interesting* rather than just *large*.

**The one-line doctrine:** *Numbers may grow, but they are never the point — every era we change **what the player is optimizing**, not just **how much**.*

---

# Part 3 — The Three Core Windows

## 16. Shared UI Frame (the rule that makes minimalism possible)

Before the three windows, we define what they have in common — because the single biggest UX risk (Risk 4: minimalism vs. legibility) is solved at the *frame* level, not per-screen.

**Principle: one persistent frame, three swappable canvases.** The player never feels they've left "the game" to visit a menu; they're moving a lens over one continuous city.

**The Persistent HUD (always on screen, all three windows):**

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  ⌂ Era: Village      🪵 240 ▲  🪨 90 ▲  🌾 55 ▼   👤 12/15   ⚠ Storm in ~3m  │  ← top bar
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                                │
│                          [ ACTIVE WINDOW CANVAS ]                              │
│                                                                                │
├──────────────────────────────────────────────────────────────────────────────┤
│            [ 🏗 Build ]      [ 📊 Manage ]      [ 🏙 City ]                     │  ← window switcher
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Top bar:** a *curated* set of key resources (not all of them) with net-rate arrows, citizen summary (assigned/total), current era, and any active **threat warning** (telegraphed, per Pillar 3). Tapping any resource opens its breakdown popover from anywhere.
- **Window switcher:** three tabs. The active window is obvious; badge counts appear when a window needs attention (e.g. unplaced buildings in inventory → badge on City; idle citizens → badge on Manage).
- **Why a shared HUD:** it keeps the *global state* glanceable at all times so each window can stay focused on its one job without re-displaying everything. This is the core trick for staying minimal *and* legible.

**The windows map onto the loop's verbs (§11):**

| Window | Loop verbs it owns | One-sentence job |
|---|---|---|
| Build | Buy, Research | Decide *what to invest in* next. |
| Manage | Hire, Assign, Reserve | Decide *who works where* and keep the economy balanced. |
| City | Place, Move, Rearrange, Expand | Decide *where things go* and watch it run. |

**Shared interaction grammar (consistent across all three):** **Select → inspect (detail panel) → act.** Learning it once works everywhere (Pillar 7). Color is used as *information, sparingly*: green = surplus/positive, amber = caution/capping, red = deficit/blocked. Nothing is red just for decoration.

---

## 17. Window 1 — Build Window

### Purpose
A clean catalog where the player spends resources on **buildings, infrastructure, upgrades, and technologies**. Per the core design, **purchases go to inventory, not into the world** — this window answers *"what do I invest in?"*, the City window answers *"where does it go?"*

### Player goals
- See what's affordable *right now* and what's newly unlocked.
- Weigh cost against benefit (and against the *other* six investment options — Pillar 4).
- Understand prerequisites for locked items, giving a sense of direction.
- Make a confident purchase and feel the forward motion ("just one more" — Goal 2).

### Layout

```
┌── BUILD ───────────────────────────────────────────────────────────────┐
│ ┌─ Categories ─┐ ┌──────── Catalog grid ─────────┐ ┌── Detail panel ──┐ │
│ │ ▸ Production  │ │ ┌─────┐ ┌─────┐ ┌─────┐        │ │  Sawmill          │ │
│ │   Housing     │ │ │Saw- │ │Mine │ │Farm │        │ │  ─────────────    │ │
│ │   Storage     │ │ │mill │ │     │ │     │        │ │  In:  🪵 2/s      │ │
│ │   Infrastr.   │ │ │✓can │ │✓can │ │✗120 │        │ │  Out: 🪚 1/s      │ │
│ │   Research ▸  │ │ └─────┘ └─────┘ └─────┘        │ │  Needs: 👤×2      │ │
│ │              │ │ ┌─────┐ ┌─────┐ ┌─────┐        │ │  Footprint: 1 lot │ │
│ │ [search 🔍]  │ │ │ 🔒  │ │ 🔒  │ │ 🔒  │        │ │  ✦ +10% next to   │ │
│ │              │ │ │next │ │next │ │next │        │ │     Forest        │ │
│ └──────────────┘ │ └─────┘ └─────┘ └─────┘        │ │  ─────────────    │ │
│                  └────────────────────────────────┘ │ Net Δ preview:    │ │
│                                                      │  🪚 +1/s 🪵 -2/s  │ │
│                                                      │  [ Buy → Inventory]│ │
│                                                      └───────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```

### Major UI elements
- **Category rail** (left): Production / Housing / Storage / Infrastructure / Research. Collapsible; minimal by default.
- **Catalog grid** (center): cards showing icon, name, primary output, and an **affordability state** (can-afford / cost-shown / locked-with-prereq). Locked cards still *visible but dimmed* — visible goals drive motivation, but greyed so they don't clutter the affordable set.
- **Detail panel** (right, on select): full stats — inputs, outputs, **workers required**, **footprint (lots)**, **adjacency hints**, prerequisites, and a **net production-delta preview** ("if you run this, your economy changes by…").
- **Buy button:** explicitly labeled **"Buy → Inventory"** so the purchase≠placement rule is taught by the UI itself.

### Interactions
- Select card → detail panel populates → Buy. Bought item drops into inventory; a subtle badge increments on the **City** tab ("something to place").
- Locked card → detail shows the exact prerequisite ("Requires: Lumber Tech") and, ideally, a one-tap jump to that prerequisite.
- Filter/sort/search; toggle "affordable only."

### Information hierarchy
1. **What can I afford / what's new** (card states + "new" badges).
2. **Cost vs. benefit** (detail panel's net-delta preview — the decision-maker).
3. **Deep stats & adjacency** (further down the detail panel, on demand).

### Quality-of-life features
- **Net-delta preview** before buying (this is the legibility killer-feature here — it turns a blind purchase into an informed one; Pillar 5).
- **Affordable-only toggle** and **search** to tame catalog sprawl.
- **Compare** two buildings side by side.
- **Favorites / pin** frequently bought items.
- **"New / recommended" badges** to guide without forcing.
- **Buy-and-place shortcut:** optional "Buy & Place now" that jumps straight to the City window with the ghost active (for players who don't want the inventory round-trip every time).

---

## 18. Window 2 — Resource / Management Window

### Purpose
The economic **dashboard and control room**. Displays every resource, its production/consumption rates, storage, and the **citizen workforce**, and lets the player **assign/remove workers** to balance the economy. This window answers *"is my economy healthy, and who should work where?"*

### Player goals
- **Diagnose** at a glance: what's capping out, what's starving, where are idle citizens.
- **Rebalance** the workforce across buildings.
- **Trace any number to its cause** (Pillar 5 made literal).

### Layout

```
┌── MANAGE ──────────────────────────────────────────────────────────────────┐
│ ┌──── Resource ledger ─────────────────┐ ┌──── Workforce ─────────────────┐ │
│ │ 🪵 Wood   240  ████████░░ +6/s  ~4m  │ │ 👤 Population        12          │ │
│ │ 🪨 Stone   90  ███░░░░░░░ +2/s       │ │   Assigned           9          │ │
│ │ 🪚 Planks  30  █░░░░░░░░░ +1/s       │ │   Idle               3  ⟵ act!  │ │
│ │ 🌾 Food    55  █████████▉ −1/s ⚠2m   │ │   Happiness        78% ▲        │ │
│ │   (tap a row → contribution breakdown)│ └────────────────────────────────┘ │
│ └──────────────────────────────────────┘ ┌──── Buildings (assignable) ────┐ │
│                                            │ Sawmill   👤 2/2  🪚1/s  100% │ │
│  [ Sort: Bottlenecks ▾ ]  [⚠ show issues] │ Mine      👤 1/2  🪨1/s   50% −│+│
│                                            │ Farm      👤 0/2  idle   ✗     │ │
│                                            │   (−/+ to assign · tap → city) │ │
│                                            └────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

### Major UI elements
- **Resource ledger:** one row per resource — amount, **storage bar**, **net rate (±/s)**, and **time-to-full / time-to-empty** ("~4m"). Amber when capping, red when depleting.
- **Workforce panel:** population total, **assigned / idle** (idle highlighted as an action prompt), and **happiness** (with trend).
- **Building assignment list:** each staffed building with current/required workers, output, **efficiency %**, and inline **−/+ worker controls**.
- **Contribution breakdown popover** (on tapping a resource): "Wood +6/s = Sawmill ×2 (+4), Forester (+2), −Upkeep (−0)." *This is the single most important legibility feature in the game.*

### Interactions
- **Assign/remove workers** via inline −/+ (or drag, on touch). Effects update live in the ledger.
- **Tap a resource** → contribution breakdown (trace to cause).
- **Tap a building** → jump to it in the City window (cross-window link — kills the silo problem).
- **Sort** buildings by efficiency / output / understaffed; **filter** to "issues only."

### Information hierarchy
1. **Health signals first:** what's capping, what's deficit, how many idle citizens (the bottleneck — drives the heartbeat loop, §13).
2. **Allocation:** workforce distribution.
3. **Per-building detail & breakdowns** on demand.

### Quality-of-life features
- **Time-to-full/empty** so caps and shortages are *predicted*, not discovered.
- **"Issues only" filter** + **sort-by-bottleneck** so the data-dense screen self-prioritizes (key minimalism move).
- **Worker presets / one-tap rebalance suggestion** ("3 idle citizens → suggest: 2 Farm, 1 Mine") — accept or ignore. Helps casual players, ignorable by optimizers.
- **Jump-to-building-in-city** from any row.
- **Surplus/deficit color coding** as the at-a-glance language.
- *(Future-friendly)* graphs/statistics over time — architected for, not built yet.

### ⚠ Special note — this is the highest-risk window for minimalism
It is inherently the most information-dense. The mitigation is **aggressive progressive disclosure**: default view shows *rates and problems*, not raw simulation detail; everything deeper (breakdowns, per-building internals, history) is one tap away. If this window ever feels like a spreadsheet the player *must* parse rather than *can* drill into, we've failed Risk 4 and must simplify.

---

## 19. Window 3 — City Window

### Purpose
The **spatial board** and the soul of the game (Pillar 2). Place, move, and remove buildings; expand land; and **watch the city live**. This window answers *"where does everything go, and how do I make the layout sing?"*

### Player goals
- Place inventory buildings onto lots for maximum **adjacency/district/logistics** benefit.
- **Rearrange** for synergy (the inexhaustible optimization puzzle — Goal 3).
- **Expand** land when space becomes the binding constraint.
- Simply **enjoy watching** a city they built come alive (core fantasy).

### Layout (the map *is* the UI — chrome is minimal and edge-docked)

```
┌── CITY ────────────────────────────────────────────────────────────────────┐
│                                                              ┌─ Overlays ──┐ │
│        ▢ ▢ ▢ ▢                                               │ ◉ None      │ │
│        ▢ 🌲🌲 ▢       (placing Sawmill — ghost)              │ ○ Adjacency │ │
│        ▢ 🏭▦ ▢  ◄ ghost shows: ✦ +10% (next to 🌲)          │ ○ Logistics │ │
│        ▢ ▢ ▢ ▢                                               │ ○ Happiness │ │
│                                                              └─────────────┘ │
│   👤→ 🏠   citizens walk to work (ambient life)                              │
│                                                                              │
│ ┌─ Inventory tray ────────────────────────────┐            [ + Expand land ]│
│ │ 🏭×1  🏠×2  🪨×1   ‹ drag onto a lot to place │            [ ⤺ Undo ]      │
│ └──────────────────────────────────────────────┘                            │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Major UI elements
- **The lot grid / map:** the central canvas, clean by default. Empty lots are subtly indicated, not loud.
- **Inventory tray** (bottom, collapsible): the buildings bought but not yet placed — drag onto a lot. Badge-linked to the Build window.
- **Placement ghost** with **live bonus preview:** while dragging, the target lot shows the *exact* adjacency result ("✦ +10% next to Forest") before you commit. **This is the heart of the spatial loop made legible.**
- **Overlay toggle** (corner): None (default/clean) / Adjacency / Logistics / Happiness heatmaps. Overlays are how we keep spatial info rich *without* permanent clutter — the answer to Risk 4 on this screen.
- **Selected-building panel** (on tap): Move / Remove / Assign workers / Upgrade, plus its current bonuses.
- **Expand-land** control and **Undo**.
- **Camera:** pan + zoom (scroll/pinch).

### Interactions
- **Drag from inventory → ghost preview → drop to place.** Cheap, tactile, reversible.
- **Select placed building → Move** (relocation is *free or cheap*, not a rebuild — see critique). **Remove** returns it to inventory.
- **Toggle overlays** to read the board as a heatmap.
- **Expand land** (spends resources; opens new lots) when you choose to.
- **Quick-assign workers** directly on a building (synced with the Manage window).

### Information hierarchy
1. **The city itself** — clean, alive, legible at a glance (default state).
2. **Placement feedback** — live bonus preview while placing (the decision moment).
3. **Overlays** — spatial analytics on demand.
4. **Per-building detail** — on select.

### Quality-of-life features
- **Live adjacency/bonus preview while dragging** (must-have; without it placement is guesswork).
- **Free/cheap relocation** so the board stays a *playground for optimization*, not a punishment for early mistakes (this directly serves Goal 3 and Pillar 3 — see critique).
- **Blueprint / planning mode:** lay out ghosts before committing resources — lets players solve the layout puzzle without spending, removing fear of "wasting" a building.
- **Overlay heatmaps** for adjacency, logistics, happiness.
- **"Highlight empty lots"** and **"highlight understaffed buildings"** quick filters.
- **Undo / redo** for placement and moves.
- **Copy/stamp a district** layout (late-game QoL; ties to automation-as-progression, Risk 5).
- **Optional pause/"planning" toggle** so players can rearrange calmly (production continues by default — calm, not forced).

---

## 20. Critique — What's Missing, and Recommended Improvements

Holding the three windows up against the pillars, several gaps appear. Each recommendation preserves minimalism via *progressive disclosure / on-demand overlays* rather than added permanent chrome.

### Gap 1 — The windows risk feeling siloed (biggest issue)
Three separate screens can fracture the experience and bury the cross-loop couplings that make this *one* system (foundational Risk 1).
**Recommendation:** **Deep cross-links everywhere.** Tapping a building in Manage jumps to it in City; tapping a locked item in Build jumps to its prerequisite; a resource breakdown can jump to the buildings producing it. The three windows should feel like three lenses on one city, stitched by one-tap context jumps. *(Built into §18/§19 above.)*

### Gap 2 — Where does worker assignment *really* live?
It's plausible in both Manage (data view) and City (spatial view).
**Recommendation:** **Both, fully synced — and that's deliberate, not redundant.** Manage is for *bulk/analytical* balancing ("rebalance my whole workforce"); City is for *contextual* assignment ("staff this building I'm looking at"). Same underlying action, two mental modes. This serves Pillar 7 (one verb, two depths) rather than splitting the player's model.

### Gap 3 — No "Welcome Back" return summary
Idle/offline progress is core, but nothing surfaces *what happened while away* — making returns feel flat and risking the "punishment vs. gift" line from Experience Goal 4.
**Recommendation:** A lightweight **return summary** on reopening: "While you were away (3h): +X resources, population +1, ⚠ a storm passed — minor delays." Frames the absence as a gift and previews any threat that needs attention. *(Full design deferred to the Offline Progression section.)*

### Gap 4 — Research/Tech has no real home
It's tucked into the Build window's category rail, but the tech tree is a *spatial/relational* object that a flat catalog serves poorly.
**Recommendation:** Keep it *reachable from Build* now, but **architect it as its own view** (a node-graph tree) that can graduate into a 4th window later without restructuring. Flagged as an **Open Question** (which surface owns long-term progression?).

### Gap 5 — Onboarding / progressive window reveal
Showing all three windows at once on minute one violates Pillar 7 (simple surface).
**Recommendation:** **Reveal windows progressively.** Start with City + a single gather action (Loop 0); introduce Build when the first purchase is possible; introduce Manage when the first worker can be assigned. The UI grows with the player's understanding. *(Detailed in the Progression/UX section later.)*

### Gap 6 — No global "what should I do?" affordance
The heartbeat loop (§13) depends on the player always seeing the next bottleneck. Right now that signal is spread across windows.
**Recommendation:** A subtle, **always-available "current bottleneck" hint** in the HUD (e.g. the threat/attention area doubling as "3 idle citizens" / "Food running low"). Glanceable, ignorable, never nagging. This is the connective tissue that makes the minute-to-minute loop legible without a tutorial pop-up culture.

### Gap 7 — Notifications & threat surfacing need a consistent home
Threats (Pillar 3) must be *telegraphed* — but where, across three windows?
**Recommendation:** The **HUD threat area is the single source of truth** for time-sensitive events (countdown to a telegraphed event, active-event status), with contextual highlights in whichever window is relevant (e.g. affected buildings glow in City). One canonical place + contextual echoes = legible, not noisy.

### Gap 8 — Empty-state and end-state clarity
What does a brand-new empty map communicate? What does a "fully optimized" screen reward?
**Recommendation:** Design intentional **empty states** (an inviting blank landscape with one obvious first action) and **completion feedback** (subtle celebration when a district is fully synergized) — minimalist positive reinforcement that doesn't rely on numbers going up.

### Minimalism scorecard (how each window stays clean)
| Window | Density risk | Primary minimalism technique |
|---|---|---|
| Build | Catalog sprawl | Affordable-only filter, search, dimmed locked items, detail-on-select |
| Manage | **Highest** (data) | Aggressive progressive disclosure; default = rates+problems only; sort/filter to issues |
| City | Spatial clutter | Map-as-UI, edge-docked chrome, overlays *replace* permanent annotations |

**Overarching recommendation:** the minimalist philosophy is preserved not by *showing less information* but by **showing the right layer at the right time** — clean defaults, one-tap depth, overlays over permanent labels, and a shared HUD that carries global state so each window can stay focused. That is the concrete, repeatable answer to Risk 4.

---

# Part 4 — The Resource Economy

> **Resolved design inputs (from the open-questions pass):** (Q1) **physical goods only** — no universal currency; (Q2) threats are fully recoverable by default, with **opt-in permanent loss of individual assets at higher difficulty**; (Q3) **Food is continuously consumed and shortage causes population *decline* down to a housing-derived floor**; (Q4) economic **pacing is still open** (see §31). These are baked into the sections below.

## 21. The Core Principle: Resources Have *Roles*, Not Just Values

The fastest way to ruin this economy is to make every resource "another pile of numbers you grind." If Stone and Tools and Cloth all *behave* identically — gather, store, spend — then having ten resources is no richer than having one. The game collapses into "bigger numbers" (Pillar 6 violated) no matter how many icons we draw.

**Our rule: every resource is defined by a distinct *behavior*, not just a distinct icon.** A resource earns its place only if it interacts with the systems differently from the others. We give each tier a different *job* in the economy:

| Tier | How you get it | What it's for | Its defining *behavior* (why it's not just currency) |
|---|---|---|---|
| **Primary** | Gathered from map nodes | Feedstock for everything | **Bulky & flow-limited** — cheap but storage/transport-heavy; interesting as a *flow*, useless to hoard |
| **Secondary** | Refined from primaries (1 building, labor) | Construction & next-tier inputs | **Storage-dense** — refining compresses storage (see §26); introduces the first chains |
| **Advanced** | Manufactured from multiple secondaries | Gating progression, big buildings | **Logistics-hungry** — multi-input, so they stress *coordination* and routing, not gathering |
| **Luxury** | Produced specifically to be consumed | Happiness, population growth, specialization | **Pure sink, never a build cost** — demand-driven; a "soft economy" parallel to the hard one |
| **Special** | Various (see §22) | Tech, labor, space, stability | Each breaks the normal rules entirely (flow-only, spatial, non-storable…) |

This single principle — *role over value* — is what keeps a 10+ resource economy from feeling like one resource wearing ten hats, and it's the spine of every decision below.

---

## 22. Resource Tiers (the concrete set)

A starter set; the tree expands per era (§30). Exact recipes/ratios are tuning values — the *relationships* are the design.

### Primary (raw) — gathered, bulky, flow-limited
- **Wood** — from forest nodes.
- **Stone** — from rock nodes.
- **Grain** — from fertile land. *Dual-role and the survival staple:* Grain is both a chain input *and* the **basic Food the population eats to stay alive** (see the Food→Population model in §24), so it's contested between building and feeding — an early, recurring tension.
- **Ore** — from mountain nodes (mid-Village onward).
- **(later) Coal / Water / Oil** — feedstock for energy and advanced chains.

*Behavior:* gathered passively by extractor buildings (after Loop 0's manual start), low per-unit storage density (bulky), and the first thing logistics has to move. You are meant to keep them *flowing into refineries*, not stacked in warehouses.

### Secondary (refined) — first chains, storage-dense
- **Planks** ← Wood.
- **Bricks** ← Stone (+ later, Clay).
- **Flour** ← Grain → feeds the food/luxury chain.
- **Metal / Ingots** ← Ore (+ fuel/energy later).
- **Tools** ← Planks + Metal. *Tools are a soft gate:* many higher buildings/recipes require Tools, making them a perennial mid-tier bottleneck.

*Behavior:* each is produced by a refiner that **consumes a primary + labor**. Refining is also **storage compression** (§26): 3 Wood → 1 Plank stores far more "value" per lot than raw Wood.

### Advanced (manufactured) — multi-input, logistics-hungry, era gates
- **Machines** ← Tools + Metal.
- **Components / Parts** ← Metal + Planks + Tools.
- **Construction Material** (Concrete/Steel) ← Stone + Metal + energy.
- **Energy / Power** — a *throughput* special (see below) that advanced chains consume in real time.

*Behavior:* require **two or more secondary inputs delivered together**, so they can't run unless your *whole supply web* is balanced and connected. These are the resources that make logistics (§27) matter and that gate era transitions.

### Luxury (consumed) — the soft economy, pure sink
- **Bread** ← Flour. **Cloth/Clothing** ← (Fiber/Wool). **Furniture** ← Planks. **Pottery** ← Clay. *(later: Electronics, Entertainment, etc.)*

*Behavior:* **never a build cost.** Luxuries are consumed *by citizens* to raise happiness and drive **population growth above the survival baseline** (§24 Food→Population). They create a continuous, *scaling-with-population* demand — a permanent sink that absorbs production growth and gives the late game a second economy to optimize that has nothing to do with construction.

### Special resources — each breaks the rules (this is where sameness dies)
- **Research Points (RP)** *(answers the open question from Part 2)* — **flow-only, not stored as a pile.** Generated by Research buildings (Library → Academy → Lab) that **consume citizens' labor + a refined good** (e.g. Tools/Books) and emit RP, which is immediately spendable in the tech tree. *Why this design:* it makes research **compete directly with growth** for both labor and refined output (a constant Pillar-4 tradeoff), instead of being a free trickle.
- **Citizens / Labor** — the living meta-resource (full design in the Citizens pass). Scarce, assignable, the second optimization axis.
- **Land / Lots** — the spatial resource: finite, expandable at escalating cost. The hard constraint behind the spatial loop.
- **Happiness** — **derived, never stored.** A 0–100 stat computed from housing, luxuries, and services. *(Reworked per review F3:)* its **primary** role is a **population-growth gate** (happy cities grow/retain; unhappy ones stall); its effect on production efficiency is **mild and banded** (Unhappy → penalty / Content → neutral / Thriving → small bonus), **not** an uncapped linear multiplier — so happiness is *a* lever, never *the* dominant one, and the luxury→happiness→output→luxury feedback loop is damped. Behaves like a "civic mood band," not a global multiplier knob. (Full effects in §48.)
- **Energy / Power** *(industrial era+)* — **throughput, near-unstorable.** Must be *produced ≥ consumed in real time*; a brownout throttles dependent buildings. *(Pruned per review F6:)* energy is **distributed over the same logistics network** as goods (one unified flow/throughput system, §40), and is introduced **staggered** from logistics-capacity limits so the player never meets two brand-new "flow" constraints at once.
- **Gold / Coin** — *(decided: there is no universal currency.)* The economy is **physical goods only** — every transaction is goods-for-goods. Gold appears *only* in the future Trade system as a **narrow, specific** sink/source (sell defined surpluses / buy defined goods at a market), never a universal convertible medium. *Why:* a universal currency would quietly collapse every tier back into "gold with extra steps," destroying the role-over-value principle (§21).

---

## 23. Production Chains

Chains are where resources stop being currencies and start being a *system*. The design goals: (a) inputs combine in **non-obvious ratios** so balancing is a puzzle; (b) chains **branch and reconverge** so one resource feeds several others (ripples); (c) chain depth grows per era.

**Example early chains (ratios illustrative):**

```
Wood ──3:1──► Planks ──┐
                       ├──(2 Planks + 1 Metal):1──► Tools ──┐
Ore  ──2:1──► Metal ───┘                                    ├─► Machines
                                                            │
Stone ─2:1──► Bricks ───────────────(construction)          │
                                                            ▼
Grain ─(eaten raw)──► Food/Survival ─────────────► Population baseline
   └──2:1──► Flour ──1:1──► Bread ──(consumed)──► Happiness ─► Growth above baseline
                                                            ▲
Planks ─────────────► Furniture ──(consumed)────────────────┘
```

**Why non-round ratios (e.g. 3:1, 2+1:1) matter:** if everything were 1:1, optimal allocation would be trivial. Ratios that don't divide evenly into your worker counts and node yields force the player into genuine allocation decisions ("I have enough Wood for 2 sawmills but only enough Ore for 1.5 smelters — what do I cut?"). The *friction of imperfect ratios* is the puzzle.

**Branch-and-reconverge (the anti-currency move in action):** Planks feed *both* Tools *and* Furniture; Metal feeds *both* Tools *and* Machines *and* Construction; Grain feeds *both* survival *and* the Bread luxury chain. So a decision about Wood or Grain throughput ripples into tools, machines, happiness, *and* population at once. No resource is an isolated number — touching one perturbs the web. That interconnection is what stays interesting at hour 30.

**Sidegrade recipes (depth + replayability):** later eras unlock *alternate recipes* for the same output (e.g. Metal from Ore+Coal *or* from Scrap; Energy from Coal *or* Water *or* Solar). Each has a different input profile, footprint, and threat exposure — so "how do I make X" becomes a strategic choice, not a fixed formula. This is a primary tool for keeping the economy fresh (§30).

---

## 24. Resource Sinks (the most important section for long-term health)

An economy with weak sinks ends in the "everything's capped, nothing matters" death state. **Every resource must have a sink that *scales with progress*** so growth is continuously absorbed and the player always has something worth doing with output. Our sinks, by behavior:

| Sink | Scales with | What it absorbs | Why it's healthy |
|---|---|---|---|
| **Production chains** | Production rate | Lower-tier resources | The primary sink; turns piles into higher-tier flow |
| **Building upkeep** | # of buildings | Resources/sec to *keep running* | Makes "build more" cost ongoing resources, not just upfront — punishes mindless sprawl |
| **Citizen consumption** | Population | Food (Grain) for survival + luxuries continuously | Grows automatically with the city; soaks up surplus; ties economy to happiness *and* population |
| **Land expansion** | City size (escalating) | Big lumps of resources | Converts hoards into space; the spatial loop's resource cost |
| **Research (RP)** | Tech ambition | Labor + refined goods | Trades economy for *depth*; competes with growth |
| **Construction & upgrades** | Optimization activity | One-time lumps | Rewards investment in efficiency over quantity |
| **Resilience / repairs / rebuild** | City size (threats scale) | Reserves during events; repairs after; **rebuild costs at high difficulty** | Makes stockpiles *purposeful*; the rebuild sink scales with chosen threat severity |
| **(future) Trade / Prestige** | End-game | Surplus / everything | Macro sinks for the very long tail |

**The cornerstone:** **upkeep + citizen consumption are *continuous, scaling* sinks.** Together they guarantee that doubling your production does *not* double your net surplus — a chunk is eaten by the bigger city it created. This is what stops runaway accumulation *structurally* (not by capping numbers), keeping the player perpetually balancing inflow against outflow. It also gives a real answer to "why can't I just hoard": hoarding starves the sinks that keep your city alive.

### Food → Population (the resolved model)
Population continuously consumes **basic Food (Grain)** to survive and **luxuries** (Bread, Cloth, …) to thrive. The two layers have different consequences — a clean split between *survival* and *growth*:

- **Adequate Food** sustains the current population. **Surplus luxuries** raise Happiness, which drives **population growth above the survival baseline**, up to housing capacity.
- **Food shortage does *not* kill citizens — they emigrate.** Population **declines gradually** (framed as citizens leaving for better prospects, not death — keeping the cozy tone) and Happiness dips. Decline stops at a **floor derived from available housing** (a guaranteed baseline that always remains — e.g. a minimum sheltered population per house; exact fraction is a tuning value). So you can stumble, but never lose the city.
- **Recovery is automatic:** restore Food → the dip in Happiness lifts and population regrows from the floor. The setback is real but temporary.

**Why this is a strong sink and still calm-safe:** Food becomes a *survival* sink that scales with population (huge, automatic absorption of Grain output) and luxuries become the *growth* sink (the soft economy). Yet it honors Pillars 3 & 8 because decline is **gradual, floored, emigration-not-death, and fully recoverable.** 

**Absence-safety note (important):** because the player can be offline, an offline Food shortfall must drift population toward the floor **slowly and gently**, so a returning player finds a recoverable dip — never a gutted city. The offline decline rate is deliberately softer than the active-play rate. *(Pacing resolved — §31 Q4: offline is a **capped catch-up buffer**, so offline decline is inherently bounded; exact rates are tuned in the Offline Progression pass.)*

---

## 25. Bottlenecks & the Shifting Binding Constraint

Bottlenecks aren't bugs to remove — they're the *content*. At any moment one thing should be the binding constraint, and **which thing it is must change over time** (the §15 doctrine). The economy is tuned so the bottleneck migrates:

```
Early Village:   raw resource throughput   (not enough Wood/Stone coming in)
Mid Village:     labor                      (buildings idle for lack of citizens)
Town:            refined throughput + land  (chains starve; nowhere to build)
Industrial:      logistics + energy         (can't move/power it all)
Modern:          balance & stability        (happiness, threat resilience, upkeep)
```

**Design rules for bottlenecks:**
- **Always legible.** The Manage window (§18) must name the current bottleneck ("Tools shortage throttling 3 buildings"). A hidden bottleneck is a frustration; a visible one is a goal.
- **Solvable several ways.** A Tools shortage can be fixed by more smelters, more workers there, a tech upgrade, better adjacency, or an alternate recipe — never one forced answer (Pillar 4).
- **Never fully solved.** Tuning targets a state where the player is *always slightly short of one thing*. Solving today's bottleneck should reveal tomorrow's. That gentle, permanent "almost there" is the engine of "just one more" (Goal 2) — without any timer or threat.

---

## 26. Storage

Storage is a *deliberate constraint*, not bookkeeping.

- **Per-resource caps.** Each resource has a storage limit; exceeding it **wastes** further production (amber warning + time-to-full in the HUD/Manage).
- **Storage costs land.** Warehouses occupy lots, so **storage competes with production and housing for space** — a direct four-way land tradeoff (§ City). You can't store your way out of every problem.
- **Density differs by tier (ties to §21):** primaries are *bulky* (low cap/lot), refined goods are *dense*. This makes **refining a form of storage compression** — converting Wood→Planks before it caps is often smarter than building another lumber yard. This is an elegant emergent decision: *do I store the raw, or refine to compress?*
- **Some resources don't store at all** (Energy, Happiness) — forcing *real-time balance* rather than stockpiling, a distinct economic skill.
- **Reserves matter (threats):** because threats consume reserves and (at high difficulty) impose rebuild costs (§24), storage isn't just overflow buffer — it's *insurance*. How much to hold vs. invest is a recurring resilience decision.

**Why caps at all (vs. infinite storage):** infinite storage removes the chain/refining tension and lets players trivialize shortages by pre-hoarding. Caps keep the economy a *flow* problem (Pillar 1: optimize the system, not the pile).

---

## 27. Transportation & Logistics

This is the system that **welds the economy to the spatial board** (directly mitigating foundational Risk 1: the two layers must reinforce each other). Inspired by Mini Motorways' clean abstraction — *not* micromanaged truck routing.

**The model (introduced gradually, era by era):**
- **Village — adjacency only.** Buildings exchange goods *for free* if adjacent/near. Logistics is implicit; placement already matters via adjacency bonuses.
- **Town — roads & hubs.** Buildings must be *connected* (roads) to **warehouses** that act as distribution hubs. Producers pull inputs from, and push outputs to, the nearest connected hub. Disconnected buildings run at a penalty. Distance adds latency. *Now layout is a logistics puzzle.*
- **Industrial — logistics capacity.** Routes/hubs have **throughput limits**; a popular route congests and throttles. Solved by more/upgraded roads, better hub placement, or decentralizing production. Logistics becomes a genuine bottleneck (§25).
- **Modern+ — automation & advanced transit** (rail, conveyors) raise capacity and reduce micromanagement (Risk 5 mitigation).

**Design constraints (to protect calm + minimalism):**
- **Abstract, not fiddly.** Players place roads/hubs and read a **logistics overlay** (§19); they do *not* schedule individual vehicles. Tension comes from *layout*, not babysitting.
- **Legible.** The logistics overlay shows flows, congestion (amber/red), and unconnected buildings at a glance.
- **Forgiving.** A bad route is a *suboptimal* layout (lower efficiency), never a failure — and relocation is cheap (§19), so logistics is a puzzle you keep improving, not a trap.

**Why logistics is essential and not optional flavor:** without it, optimal play is "cram every building together" and space is half-meaningful. Logistics gives *distance* a cost and *connection* a value, turning the whole map — not just adjacent tiles — into the optimization space. It's the mechanic that makes a *city*, not a cluster.

---

## 28. Production Scaling

How output grows determines whether the game rewards *accumulation* (bad) or *optimization* (our goal). We provide **multiple competing scaling axes**, each with its own brake, so there's never one dominant "spam X" strategy:

| Scaling axis | How output grows | Its brake |
|---|---|---|
| **More buildings** | Linear copies | Eats land + labor + upkeep; cost per copy escalates |
| **More workers/building** | Up to a cap | Diminishing returns past optimal staffing |
| **Building upgrades** | More output per lot/worker | Costs advanced resources + RP |
| **Adjacency / districts** | Spatial multipliers | Finite good neighbors; diminishing returns |
| **Happiness** | Mainly **more workers** (growth gate) + a *mild banded* efficiency nudge — *not* a global multiplier (F3) | Requires luxury/service investment; efficiency effect is capped |
| **Tech** | Multipliers + *new recipes* | RP-gated; competes with growth |
| **Automation (late)** | Removes labor cost | Era-gated; advanced-resource hungry |

**The key tuning lever — make quantity expensive, efficiency cheap.** Building cost should **escalate per copy** (idle-standard geometric growth, e.g. ~1.15× each) while per-building output stays roughly flat. The intended consequence: brute-force "build 50 sawmills" gets prohibitively expensive, *pushing the player toward efficiency paths* (upgrades, adjacency, happiness, tech) — which are exactly the *optimization* activities the game is about (Pillar 1). We are using the cost curve to *teach* the player that arranging is better than amassing.

**Production scaling must also stay spatial:** because adjacency and logistics are scaling axes, you literally cannot reach top efficiency without engaging the board (reinforces Risk 1 mitigation again).

---

## 29. Balancing Philosophy

Principles the (later) detailed balancing pass will implement:

1. **No dominant resource or strategy.** Each tier has a distinct demand profile; each scaling axis hits a different brake. We continuously check that no single line of play strictly beats the others (defends Pillar 4 / Risk 3).
2. **Tune for "perpetually almost balanced."** The target equilibrium is the player being *slightly short of one rotating thing* — never fully starved (frustrating), never fully sated (boring). Surplus in one resource should be convertible into progress on the bottleneck (chains, trade, research) so surplus is never *dead*.
3. **Brakes are the balance knobs.** We balance primarily by tuning *sinks and brakes* (upkeep, consumption, ratios, cost curves, diminishing returns), not by nerfing outputs. This keeps growth *feeling* good while staying bounded.
4. **Legible math.** Every rate is traceable (§18 breakdowns). We avoid hidden multipliers; difficulty comes from *interesting interactions*, never obscured numbers (Pillar 5).
5. **Numbers grow, meaning doesn't inflate.** Per §15, each era changes *what* you optimize. Multipliers exist but are always paired with a new *qualitative* element (recipe, constraint, threat) so growth never becomes the only thing happening.
6. **Calm-safe by construction.** No sink may create an *unrecoverable* spiral and none may punish absence in the default mode (Pillar 3/8 + Threat Charter). Shortages degrade gracefully (slower growth, population decline to a *floor*, mild happiness dip), never total collapse. The opt-in permanent-loss difficulty is the *single, player-chosen* exception, and even it never produces a whole-city game-over.

---

## 30. Keeping the Economy Interesting After Dozens of Hours

Concrete mechanisms, layered so novelty keeps arriving:

1. **New chains every era** — qualitative additions (energy, components, electronics), each adding new bottlenecks and ripples, not just bigger numbers.
2. **The shifting binding constraint** (§25) — you're always solving a *different* problem.
3. **Alternate recipes / sidegrades** (§23) — "how do I make X" stays a live strategic choice; supports experimentation (Long-Term Goal).
4. **Branch-and-reconverge interconnection** (§23) — a deep web means optimizing one node perturbs many, so the system never fully "settles."
5. **The luxury/happiness soft economy** — a second, demand-driven economy (population well-being) layered over the hard production economy, optimized differently.
6. **Logistics & energy as late constraints** — entirely new *kinds* of optimization (flow, throughput, real-time balance) that didn't exist early.
7. **Threats audit the economy** — each crisis stresses your weakest link, periodically reopening "solved" parts of the economy for re-optimization.
8. **(Future) Trade & Prestige** — macro layers (convert surplus; reset with meta-bonuses + modifiers) for the very long tail; architecture leaves room (Future Expansion).

**The throughline:** the economy stays interesting because it keeps **changing what it asks of you** — gather, then refine, then balance ratios, then route, then power, then stabilize, then experiment — rather than asking the same thing in larger amounts.

---

## 31. Open Economy Questions

Status after the open-questions pass:
- **Q1 — Universal currency? ✅ RESOLVED:** physical goods only; trade-era Gold as a narrow sink/source (§22).
- **Q2 — Threat consequences? ✅ RESOLVED:** fully recoverable by default; **opt-in permanent loss of individual assets at higher difficulty** (rebuild sink, §24; charter amended in Pillar 3).
- **Q3 — Food / consumption model? ✅ RESOLVED:** continuous consumption; **shortage → gradual population decline to a housing-derived floor** + happiness dip; emigration not death; recoverable (§24 Food→Population).
- **Q4 — Economic pacing target? ✅ RESOLVED:** **idle = a capped catch-up buffer** (offline gives a meaningful but *limited* trickle; real progress and optimization happen in *active* sessions — a PC-optimizer cadence), and a **~10–20 hour first playthrough** (a curated arc, roughly 2–3 hours per era, with prestige/replay as the long tail). See *Pacing Targets* below.

### Pacing Targets (resolved) — the number-tuning north star
- **Offline is a capped catch-up buffer, not the main engine.** Offline accrual is meaningful but **clamped to a ceiling** (e.g. "up to N hours' worth"), so returning players are *rewarded, never able to AFK to victory*. The cap size is the single most important pacing lever and will be tuned in the Offline Progression pass.
- **Active sessions carry the progression.** Production and cost curves are tuned so that an engaged session *always has a meaningful decision available* (a bottleneck to solve, a layout to improve) — the heartbeat loop (§13) is the real driver. This matches the **Cozy Optimizer / Systems Tourist** as primary beneficiaries and confirms a **PC-first** lean (mobile port remains possible but secondary).
- **Arc length ~10–20h, ~2–3h per era.** Era cadence is brisk enough that a new mechanic arrives every couple of hours (sustains novelty, Pillar 6) and the full Settlement→Advanced arc is *completable* — after which **prestige** (future) supplies replay/long-tail, rather than an endless first run.
- **Implication for Food decline (§24):** since offline is capped and buffered, offline Food shortfall can only drift population *gently and within bounds* — a returning player meets a small, recoverable dip, never a gutted city. This makes the resolved Food→Population model fully compatible with the catch-up-buffer pacing.

---

# Part 5 — The Building & City System

> This part makes Pillar 2 ("Space Has Meaning") concrete. It expands the logistics sketch from §27 into a full model and adds the new spatial mechanics: building anatomy, categories, terrain, adjacency, and districts. Flow recap: **Build window → inventory → manually placed in the City window → active once placed & staffed** (purchase ≠ placement, §17/§19).

## 32. Design Goal: Placement Is the Puzzle, Not the Paperwork

The brief is explicit: *buildings should encourage optimization, not just fill empty space.* This is the make-or-break of our whole concept — if placement is cosmetic, we're a flat idle game with a decorative map (foundational Risk 1).

So we adopt one hard design thesis: **density must cost something.** A player who simply crams the map full must end up *worse off* than a player who arranges thoughtfully. Every mechanic below exists to make "fill every lot with copies" a *losing* strategy and "arrange a legible, efficient, balanced city" the *winning* one. Concretely, we achieve this with four interlocking pressures:

1. **Negative adjacency / nuisance** (§36) — wrong neighbors hurt, so blobbing backfires.
2. **Diminishing returns on repetition** (§36–37) — the 5th identical building is worth far less than the 1st.
3. **Terrain constraints** (§35) — the best spots are *specific and scarce*, so location is a real choice.
4. **Logistics strain** (§40) — density without infrastructure throttles itself.

When these hold, the player's goal shifts from *"how much can I fit?"* to *"how well can I arrange?"* — which is exactly the **"I made this run beautifully"** experience goal (Goal 1) and Pillar 1 (optimization *is* the game).

---

## 33. Building Anatomy (the data template every building shares)

Every building is defined by the same schema, so the system is uniform and implementation-ready. This template *is* the spec an engineer/AI would build to:

```
Building {
  id, name, category
  footprint:        lots occupied (1×1, 1×2, 2×2…)         // bigger = more powerful but harder to place well
  placement_rules:  terrain/node requirements               // e.g. "on Forest", "adjacent to Water"
  inputs:           [{resource, rate}]                       // consumed/sec when running
  outputs:          [{resource, rate}]                       // produced/sec when staffed
  workers:          {required, optimal, max}                 // staffing curve (see Citizens pass)
  upkeep:           [{resource, rate}]                        // ongoing cost just to exist (§24 sink)
  adjacency_profile:[{target, effect}]                       // likes/dislikes (§36)
  range:            logistics/service radius (if any)         // warehouses, civic buildings
  upgrade_path:     [next tiers]                              // sidegrades/upgrades (§28)
  nuisance:         {type, radius, severity}                 // pollution/noise hurting neighbors (§36)
}
```

**Why a shared schema:** it keeps the game *legible* (every building reads the same way in the Build detail panel, §17) and keeps the system *additive* (new buildings = new data rows, no new code) — serving Pillar 5 and the scope-control goal.

---

## 34. Building Categories

Categories map onto the resource economy (Part 4) and each has a *distinct placement logic* — this is what makes placement feel different per type rather than samey.

| Category | Examples | Placement logic (why it matters spatially) |
|---|---|---|
| **Extractors** | Lumber Camp, Quarry, Farm, Mine | **Terrain-locked** — must sit on/adjacent to a resource node (§35). The scarcest, most defining placement decision. |
| **Refineries** | Sawmill, Smelter, Mill | Want to be **near their extractor** (input adjacency) to cut logistics; first real chain-placement puzzle. |
| **Factories** | Toolworks, Machine Shop, Foundry | **Multi-input** → want to sit where several supply lines converge (a logistics nexus). |
| **Housing** | Tents, Houses, Apartments | Want **services near, nuisance far** (§38); competes for land with production. |
| **Civic / Service** | Market, Well, School, Clinic, Park | **Radius buildings** — buff everything in range; placement is about *coverage*, not adjacency. |
| **Logistics** | Road, Warehouse, Depot, Rail | The connective tissue; defines the network topology (§39–40). |
| **Research** | Library, Academy, Lab | Consume labor + refined goods → want to sit near housing (workers) and supply (§22 RP). |
| **Power** *(industrial+)* | Generator, Plant, Solar | Supply a real-time throughput resource over a range; nuisance-heavy → siting tension. |
| **Wonders / Unique** *(late)* | one-of-a-kind landmarks | Powerful global effects; a single high-stakes placement decision. |
| **Decoration** *(future)* | parks, plazas | Minor happiness; uses "wasted" space productively (anti-blob filler with a purpose). |

**Why categories at all:** they give the player a *mental taxonomy* (Pillar 7 — simple surface) and let us tune placement behavior per role (extractors are about terrain, civic about radius, factories about convergence), so the spatial puzzle has *variety* instead of one repeated adjacency rule.

---

## 35. Terrain & the Map (why every map is a unique puzzle)

Inspired by Islanders/Dorfromantik: the **map is the first constraint**, not a blank grid.

- The map is a grid of **lots** over **terrain types**: Plains (buildable), Forest, Rock, Mountain, Fertile soil, Water, and later biome variants.
- **Resource nodes** sit on terrain: forests give Wood, rock gives Stone, etc. Extractors must be placed **on or adjacent to** the matching node, and a node has **finite simultaneous slots** (only so many camps can exploit one forest) — so prime spots are *scarce and contested*.
- Terrain also gates other buildings (Water enables Mills/Ports; flat Plains needed for big factories) and provides adjacency flavor (building beside Water or Forest can give amenity bonuses to housing).

**Why terrain matters (gameplay):** it makes **each map a distinct optimization problem** (replayability + the experimentation Long-Term Goal), forces *location* to be a genuine decision (you can't put the sawmill just anywhere — it wants to be by *that* forest), and seeds the natural tension between exploiting good terrain for production vs. preserving pleasant terrain for happy housing. The map stops being wallpaper and becomes the puzzle board.

**Grid topology (✅ confirmed — senior-dev review):** a **square grid with orthogonal adjacency** (4 neighbors; diagonals are "near" but weaker). *Why square over hex:* far more legible for placement and overlays (Pillar 5 / minimalism), easier to read footprints and roads at a glance, and simpler to implement/serialize. Hex offers richer 6-neighbor adjacency but our mechanics are *rectangular* (multi-lot footprints, roads, districts) — a square-grid paradigm — so clarity and fit win. (Dorfromantik's influence is its *cleanliness*, not its hex grid.)

---

## 36. Adjacency Bonuses (the heart of the spatial puzzle)

Adjacency is the primary reason placement matters lot-by-lot. The design rule that makes it a *puzzle* rather than a *checklist*: **adjacency is two-sided — buildings have both *likes* and *dislikes*.** A one-sided "put synergistic things together" system degenerates into one giant blob; two-sided adjacency forces real spatial tradeoffs.

**Four adjacency types:**

| Type | Example | Effect | Why it's good design |
|---|---|---|---|
| **Input adjacency** (+) | Sawmill next to Forest / Lumber Camp | +output, −logistics need | Rewards co-locating a chain; makes supply lines spatial |
| **Synergy adjacency** (+) | Market next to Houses; School next to Houses | +happiness/efficiency | Encourages mixed, *legible* neighborhoods |
| **Nuisance adjacency** (−) | Factory/Smelter next to Houses | −happiness; −efficiency | The key brake — forces separation, kills blobbing |
| **Crowding adjacency** (−) | Many identical extractors on one node; same building stacked | diminishing/penalized | Stops "spam one building"; pushes spreading out |

**Core rules:**
- **Diminishing returns.** Each additional source of the *same* bonus adds less (e.g. +10%, +6%, +3%…). The reward curve flattens, so stacking is never the runaway-best play — *arranging diversely* beats *repeating*.
- **Positive and negative coexist on the same tile.** A lot might give a Factory +input from a neighbor but −happiness to a nearby house. The player weighs *net* value — that weighing *is* the puzzle (Pillar 4).
- **Bonuses are previewed live** while dragging (the ghost shows the exact net effect, §19) — so the puzzle is legible, not guesswork (Pillar 5).
- **Magnitudes are tuning values**; the *relationships* are the design.

**Why adjacency improves gameplay:** it converts "where do I drop this?" from a non-decision into the richest micro-decision in the game — one with a visible, immediate, *traceable* payoff. It rewards the cozy-optimizer's pleasure (a clever placement for a few % gain) and, crucially, the two-sided design means **the optimal city has structure** (production separated from housing, chains clustered, services spread for coverage) rather than an undifferentiated mass — delivering the "beautiful, legible city" fantasy.

---

## 37. Districts (the regional optimization layer)

Adjacency operates lot-by-lot; **districts** are the higher-order layer that turns individual placements into *regional planning*.

**Design: districts are *emergent*, not zoned.** When **N related buildings cluster** (e.g. 3+ production buildings adjacent-connected), they automatically form a **district** with an escalating shared bonus at thresholds (3 / 6 / 10 buildings). We deliberately avoid a separate "zoning tool" — emergence keeps the UI minimal (Pillar 7) and lets districts *form organically* from good play.

- **District types** mirror categories: Industrial, Residential, Commercial/Market, Research, etc.
- **Escalating-but-diminishing bonus:** bigger districts give a better *shared* multiplier, but with diminishing per-building returns *and* rising downsides — concentrated **nuisance** (an industrial district is a worse neighbor) and concentrated **logistics demand** (it needs heavy feeding, §40).
- **District tension:** the optimal district size is a *balance point*, not "max" — big enough for the threshold bonus, not so big it poisons its surroundings or starves its supply. That balance point is a meaty optimization decision and it *moves* as you unlock tech/transport.

**Why districts improve gameplay:** they add a **second spatial scale** (region, not just tile), giving long-term planners a richer puzzle without adding UI (it's emergent). They create the deeply satisfying "specialized zones" identity — a humming industrial quarter, a leafy residential area — which is both an optimization win *and* an aesthetic/fantasy win (the "beautiful city" you're proud of). And the size-balance tension means districts never collapse into "just build bigger" (Pillar 6).

---

## 38. Housing (population as a spatial system)

Housing is where the labor economy (Part 4 / Citizens pass) meets the board.

- **Provides population capacity** — total housing sets the cap (and, per §24, the *floor* population can't fall below in a food shortage).
- **Tiers increase density:** Tents → Houses → Apartments → Towers occupy similar footprints but hold more citizens — *densifying* is an alternative to *expanding* (a land-vs-resource tradeoff).
- **Happiness is spatial:** housing gains happiness from nearby **services and amenities** (Market, Park, Water, scenic terrain) and loses it from nearby **nuisance** (factories, power). So *where* you live matters, not just that you're housed.
- **Commute (gentle version):** housing near workplaces grants a small efficiency/happiness bonus; far-flung housing is mildly worse. Kept **soft and optional** — a bonus to chase, never a penalty to micromanage (protects Pillars 3 & 8 / Risk 5). It rewards integrated neighborhoods without forcing labor-routing busywork.

**Why housing matters spatially:** it makes the city a *place people live*, not just a factory. The services-near / nuisance-far rule is a direct counter-pressure to production clustering — you're constantly negotiating the boundary between "where I make things" and "where people live," which is the central spatial tension of any real city and a perfect generator of meaningful tradeoffs (Pillar 4).

---

## 39. Warehouses & Storage-as-Network

Warehouses are a **single building that does two jobs** (an elegant economy move):

1. **Storage capacity** — they hold resources (the §26 caps live in warehouses; storage costs land).
2. **Logistics hub** — they are the **distribution nodes** of the road network (§40). Buildings within a warehouse's range/connection draw inputs from and deposit outputs to it.

- **Range/throughput** define how many buildings a warehouse can service; a busy district may need several.
- **Placement defines network topology:** a well-placed central warehouse serves a whole district cheaply; poor placement leaves buildings stranded or congested.
- **Tier upgrades** raise capacity, range, and throughput.

**Why this design improves gameplay:** fusing storage + hub means storage is never abstract bookkeeping — it's a *spatial network decision*. Deciding where warehouses go is deciding how goods flow, which ties the storage sink, the logistics system, and the district layer into one coherent placement puzzle (reinforcing Risk 1 mitigation — the economy literally runs through space).

---

## 40. Roads, Logistics & Transportation (full model — expands §27)

This is the system that makes **distance** cost something and **connection** valuable — the mechanic that turns the whole map (not just adjacent tiles) into the optimization space. Abstract and clean, à la Mini Motorways — **no vehicle micromanagement.**

**The connectivity model:**
- **Adjacent buildings trade for free** (input adjacency, §36) — no road needed. This keeps the early game simple and rewards tight chains.
- **Non-adjacent buildings must be road-connected to a warehouse** to exchange goods. Producers push outputs to, and pull inputs from, the nearest connected hub.
- **Disconnected = penalty:** an unconnected building runs at reduced efficiency (it can only use what's adjacent). Never a hard failure — just suboptimal (Pillar 3, forgiving).
- **Distance adds latency; routes have capacity** (industrial era) — a congested route throttles, shown in the logistics overlay (amber/red).

**One unified flow system, not two *(pruned per review F6):*** later-game **energy/power is distributed over this same network** — power flows along the same connected grid that goods do, governed by the same capacity/congestion model and read on the same overlay. We deliberately do **not** ship a separate parallel "energy logistics" system; there is *one* throughput concept the player learns once. The two throughput *constraints* (goods route-capacity, then power) are also **staggered across eras** (below) so the player never confronts two brand-new flow systems simultaneously.

**Roads as objects:** roads occupy **connective space between lots** (cheap, lightweight), so the puzzle is *routing efficiently*, not sacrificing precious build lots to pavement. They're trivially cheap to place and **free to reroute** (board-as-playground, §19).

**Transportation tiers (era-gated, per §27; throughput constraints staggered per F6):**

| Era | Transport | What changes |
|---|---|---|
| Village | Adjacency / footpaths | Implicit; placement = adjacency only |
| Town | **Roads + warehouses** | Connectivity & hubs; layout becomes a network puzzle |
| Early Industrial | **Goods route capacity + rail/trucks** | *Goods* throughput limits appear → logistics becomes a real bottleneck (§25) |
| Late Industrial | **Power on the same grid** | *Energy* flows over the existing network — same model, new payload (staggered after route-capacity, F6) |
| Modern+ | **Conveyors / transit / automation** | Higher capacity, less micromanagement (Risk 5 mitigation) |

**Why logistics improves gameplay:** without it, the optimal city is one tight blob and 90% of the map is meaningless. Logistics gives *spread-out* layouts a reason to exist (reach distant terrain/nodes) and *connection quality* a payoff, making the **entire map** the puzzle board. It's introduced gradually so it never overwhelms newcomers (Pillar 7), and it stays a *layout* problem (placing roads/hubs) rather than a *babysitting* problem (routing trucks) — preserving calm (Pillar 3).

---

## 41. How It All Prevents Space-Filling (the synthesis)

Pulling the thesis (§32) together — the specific reasons "cram the map" loses to "arrange thoughtfully":

| Pressure | Mechanism | Result |
|---|---|---|
| **Wrong neighbors hurt** | Nuisance & crowding adjacency (§36) | A dense blob tanks its own happiness & efficiency |
| **Repetition decays** | Diminishing returns (§36–37) | The 5th identical building barely helps; variety wins |
| **Best spots are scarce** | Terrain & node slots (§35) | Location is a real choice; you can't ignore the map |
| **Density needs infrastructure** | Logistics strain & route capacity (§40) | Over-concentration throttles without heavy hub/road investment |
| **More buildings cost more** | Escalating cost + upkeep (§28/§24) | Filling space is unaffordable *and* drains upkeep |
| **Empty space has uses** | Buffer zones, future decoration/parks | "Wasted" space is sometimes the optimal play |
| **Densify vs expand** | Housing tiers, land cost (§38/§24) | Growth is a *choice between strategies*, not "fill then expand" |

**Net effect:** the winning city is **legible, specialized, well-connected, and *not* maximal** — which is precisely the aesthetic and emotional payoff we promised (Goal 1, Pillars 1 & 2). Optimization, not occupation, is the game.

---

## 42. Era Progression of the Spatial System

The spatial system deepens era-by-era (Pillar 6), each era adding a new placement consideration rather than just more buildings:

```
Settlement:  terrain + node placement (extractors)            → "where's the resource?"
Village:     adjacency bonuses + housing/happiness siting      → "who are my neighbors?"
Town:        roads, warehouses, emergent districts             → "how does it connect?"
Industrial:  route capacity, power range, nuisance management  → "can I feed & power it?"
Modern:      services coverage, specialization, transit        → "is it livable at scale?"
Advanced:    automation, wonders, grand layout optimization    → "can I perfect the whole system?"
```

Each new layer **re-opens the optimization of the city you already built** — when roads arrive, your tight Village blob is suddenly suboptimal and there's a fresh puzzle in everything you own (the long-term-loop engine, §14). This is how the spatial game stays interesting for the full ~10–20h arc and into prestige.

---

# Part 6 — The Citizen System

> Citizens are the **second optimization axis** (Pillar 1, the first being space). They interlock with everything already designed: they staff buildings (§33), grow from housing + food + happiness (§24, §38), and are the scarce resource the marginal-investment decision allocates (§11). This part defines how that axis works *without* becoming the tedium trap of colony sims (foundational Risk 5).

## 43. The Guiding Tension: Valuable Labor, Zero Tedium

Your brief names the exact knife-edge: citizens must be *one of the most valuable resources* (so decisions about them are weighty) **and** management must *not become tedious* (Pillar 8 / Risk 5). These pull in opposite directions — the more control you give the player over labor, the more busywork you risk.

We resolve it with one principle: **value comes from scarcity and allocation; tedium comes from granularity and forced re-fiddling — so we keep the stakes high and the granularity low.**

Concretely:
- Citizens are an **aggregate pool**, never named individuals to track. *(Kills the #1 source of colony-sim tedium.)*
- Assignment is **set-and-forget** — workers stay put until *you* choose to re-optimize; nothing forces churn.
- Depth lives in **slow-moving strategic levers** (happiness, education mix, automation choices), not per-unit micromanagement.
- **Stability is rewarded** (veterancy, §50), so the optimal behavior is *not* constant fiddling — the anti-tedium incentive is baked into the math.
- **Automation sheds management as the city scales** (§51), so complexity *falls* exactly when it would otherwise explode.

Everything below is in service of that resolution.

---

## 44. The Citizen Model

- **Population is a pool**, expressed as a count. We **abstract away age/dependents** — population *is* the available labor pool (a deliberate simplification for legibility and anti-tedium; "children/retirees" are flavor, not a mechanic).
- Each citizen can **hold one job** (staff one building slot). Unassigned citizens are **idle** (a visible, actionable state — see HUD/Manage badges, §16/§18).
- Citizens have **one unified, aggregate progression vector — Workforce Skill** *(merged per review F6; was two separate systems)* — coarse and low-maintenance, with two dimensions that live **on the workers, not on building locations**:
  - **Specialization** (qualitative) — a worker's *type* (Laborer → Artisan / Engineer / Scholar…), gained via Education (§49).
  - **Experience** (quantitative) — efficiency that accrues from time spent *in a role* (§50). *Because skill is worker-attached, **relocating a building keeps its skilled workers and their experience** — so rearranging the city, our core joy, is never punished (fixes review F1).*
- **Happiness** is a city-wide derived stat (§48) whose **primary** effect is the population-growth gate, with only a *mild banded* efficiency nudge — a major lever, but deliberately not a dominant global multiplier (reworked per review F3).

**Why a pool, not individuals:** at 5 citizens, named colonists are charming; at 150, they're a spreadsheet of misery. A pool scales cleanly to a big city while keeping every decision aggregate and glanceable. Character/identity, if ever wanted, is a *cosmetic* future layer — never a management burden.

---

## 45. Hiring / Population Growth

Citizens arrive **organically**, with the player controlling the *rate* through levers — not by clicking a "hire" button per person (which would be tedious at scale and clash with idle pacing).

**The growth model (ties to §24 Food→Population):**
- Growth requires **housing capacity** (room to live), **food** (Grain to sustain), and **happiness** (the pull that attracts/retains people).
- With surplus food + spare housing + good happiness, population **grows toward housing capacity** over time (immigration/birth, abstracted).
- Below the food line, population **declines to the housing-derived floor** (emigration, recoverable — §24).
- Growth happens **while idle too** (capped, per the catch-up-buffer pacing, §31 Q4), so returning players find new citizens waiting — a small gift (Goal 4).

**The player's levers (the meaningful "hiring" decisions):**
- Build/upgrade **housing** → raise the cap (and invite immigrants).
- Raise **happiness** (luxuries, services) → faster growth + retention.
- Secure **food** → protect the population you have.

**Why organic-with-levers:** it makes "growing your workforce" a *strategic investment* ("do I spend this turn's resources on housing/happiness to grow labor, or on production now?") rather than a clerical action. It's idle-friendly (grows while away), legible (three clear inputs), and turns population into something you *cultivate*, reinforcing the stewardship fantasy (§6).

---

## 46. Assigning Workers & the Staffing Curve

Assignment is the moment-to-moment core of the labor axis. From building anatomy (§33), every building has a **staffing curve** `{required, optimal, max}`:

```
 output
   ▲
   │           ┌───────  ← max (overstaffed: flat/wasted workers)
   │        ╱
   │      ╱   ← optimal (best workers-per-output)
   │    ╱
   │  ╱
   └─┴──────────────────► workers
     ↑ required (below this: idle / 0 output)
```

- **Below `required`:** the building can't run (or runs at a heavy penalty). 
- **`required → optimal`:** strong, roughly linear output gains — the efficient zone.
- **`optimal → max`:** diminishing returns — extra workers help a little but are usually better spent elsewhere.

**Why the curve is the whole game (in miniature):** it turns assignment into a genuine optimization — *"do I staff ten buildings to `optimal`, or three to `max`?"* With scarce labor (§47), the answer is usually "spread to optimal," which means the player is constantly making the kind of efficiency tradeoff the game is about (Pillar 1/4). It also means overstaffing is *visibly wasteful* (legible, Pillar 5), gently teaching good play.

**Where you assign (recap):** **Manage window** for bulk/analytical balancing, **City window** for contextual "staff this building I'm looking at" — synced (§18/§19). Both use −/+ or drag; effects update live.

---

## 47. Worker Limits & Scarcity

Scarcity is what makes labor *valuable* — without it, assignment is trivial. Three nested limits create it:

1. **Per-building cap** (`max` staffing) — no building soaks infinite labor.
2. **Global cap** = population = **housing-limited** (§38). You can never staff everything at once early/mid game.
3. **Specialization caps** — specialized buildings need specialized workers, which are a *limited sub-pool* (§49). You can have plenty of Laborers and still be starved for Engineers.

**The intended feeling: you are almost always short of labor somewhere.** This is deliberate — it makes every assignment an opportunity cost (staffing the Toolworks means *not* staffing the Lab) and keeps the second optimization axis perpetually live (Pillar 4). Specialization scarcity adds a *qualitative* shortage (a new bottleneck type, §25) on top of the quantitative one, so "I need more workers" matures into "I need more *Engineers*" as the game deepens.

---

## 48. Happiness  *(reworked per review F3 — was a compounding global multiplier)*

Happiness is **one of the most important non-spatial levers** — a single legible stat with multi-system effects — but it is deliberately **not** a runaway global production multiplier (the original design risked a dominant strategy + a feedback spiral; see review F3).

**Inputs (what raises/lowers it):** housing quality, **luxury** consumption (the soft economy, §22), **service coverage** (Market/Well/School/Clinic/Park, §34), **nuisance** proximity (−, §36), **food** adequacy, and overcrowding.

**Effects — primary is *growth*, not a multiplier:**
- **Population growth/retention (the primary effect).** High happiness pulls citizens in and retains them; low happiness stalls growth or (with food failure) speeds decline. *This is how happiness mainly scales your output — **indirectly, by giving you more workers**, not by multiplying existing ones.* It competes with "build more" via the *labor* it unlocks.
- **Mild, banded efficiency nudge (not linear/uncapped).** Efficiency moves in **discrete bands** — e.g. **Unhappy** (small penalty) / **Content** (neutral) / **Thriving** (small bonus) — with a hard cap. It rewards keeping people content without making "stack happiness forever" the dominant play.
- **(Gentle) unrest threshold** — sustained *Unhappy* can trigger a *telegraphed, recoverable* unrest event (Threat Charter, §Pillar 3) — a stake, never a punishment.

**Loop damping (the key fix):** because the big payoff is *growth* (slow, floored, capped by housing) and the efficiency effect is *small and banded*, the luxury → happiness → output → afford-more-luxury loop **cannot run away or death-spiral**. Happiness is a strong, steerable lever among several — never the one knob that beats all others (preserves Pillar 4 / the "perpetually almost balanced" target, §29).

**Why happiness still improves gameplay:** it ties the luxury/service economy to your *population* via a single readable number, giving a rich non-spatial optimization path (grow a thriving city) — through a handful of high-level investments, not per-citizen mood management — while making the population feel *alive* (the stewardship fantasy).

---

## 49. Workforce Skill — Specialization & Education  *(unified labor-quality system, per review F6)*

> **One labor-quality system, two dimensions.** Per review F6, what were two overlapping systems (specialization-via-education and building-veterancy) are merged into a **single Workforce Skill vector that lives on the workers**: a *qualitative* dimension (**Specialization**, this section) and a *quantitative* one (**Experience**, §50). Crucially, skill is **worker-attached, not building-location-attached**, so moving a building never destroys skill (fixes review F1). This section covers the qualitative dimension.

This is the **qualitative** labor layer — managing a *workforce composition*, not just a headcount.

**Specialization types (kept coarse — a few, not dozens):** e.g. **Laborer** (generic, default) → **Artisan** (refineries/crafts), **Engineer** (factories/machines), **Scholar** (research), with era-appropriate additions. Advanced buildings **require** specific specialists to run.

**Education is the mechanism:** **Education buildings** (School → University → Research Institute) convert generic citizens into specialists.
- Education **takes time, resources, and the citizen** — a citizen "in school" is temporarily *out of the workforce* (opportunity cost) and emerges as a specialist.
- **Tiered:** basic → skilled → expert, gating higher buildings.

**Why specialization + education improve gameplay:**
- They convert "labor" from one fungible number into a **portfolio with its own bottlenecks** (the Engineer shortage, §47) — more strategic depth, still aggregate (no per-citizen skill trees).
- Education has **lead time**, which forces **forward planning**: *"the Industrial era needs Engineers — I should start schooling now."* Planning ahead is a satisfying, low-frequency decision (you set an education pipeline, not micromanage students), generating opportunity-cost tension without busywork.
- It **gates progression** meaningfully — you advance not just by affording advanced buildings but by *developing the people to run them*, a more interesting wall than a resource cost (Pillar 6).

---

## 50. Workforce Skill — Experience (promotions)  *(the quantitative dimension; corrected per review F1)*

The **quantitative** dimension of Workforce Skill (§49): efficiency that grows from time spent *doing a role*. *(Originally designed as building-attached "veterancy," which review F1 caught as punishing relocation — our core joy. Corrected below to be **worker/role-attached**.)*

**Model: experience accrues per *worker role*, and travels with the workers — not with the building's location.** The longer a worker (pool) performs a given **role/job-type**, the more **experienced** they become, tiering up efficiency (Novice → Skilled → Veteran, +x% each). Promotions = these experience tiers; a Laborer who masters a role can also be promoted toward Specialization on the job.

- Tracked at the **role/worker level** (aggregate) — legible, zero-maintenance, no individual careers.
- **Relocating a building keeps its crew and their experience** — *rearranging the city, our central pleasure (Goal 3, Pillar 2), is never penalized* (the F1 fix).
- The only thing that slows/decays experience is **switching a worker to a *different role/job-type*** (re-training cost) — not moving where they work.

**Why this (corrected) design is the right fit:**
- It **rewards engagement with our headline feature** instead of taxing it: you can freely re-optimize layout (move buildings) without losing skill, so the inexhaustible layout loop stays friction-free.
- The remaining **stability-vs-flexibility tradeoff** (Pillar 4) is now correctly located: it's about *re-tasking labor to new roles* (which costs experience), not about *where buildings sit* (which doesn't). Anti-tedium for *assignment churn* survives; the false penalty on *spatial churn* is gone.
- It still gives a city *maturing* over time — a soft progress that isn't "bigger numbers" (your crews got *better*).

---

## 51. Automation (Late Game)

Automation is the **answer to scale** — and the deliberate payoff for Risk 5. As the city grows, manual labor management could balloon; automation makes complexity *fall* right when it would peak.

**Two kinds:**
1. **Production automation** — late-era tech/buildings that **reduce or eliminate worker requirements**: machines do the labor. Automated buildings instead consume **advanced resources + energy** (§22). This is a **sidegrade, not a strict upgrade** — you trade a labor cost for a capital/energy cost — so it stays a real decision (what's scarcer right now, people or power?).
2. **Management automation (QoL unlocks)** — tools like **auto-assign idle workers**, **auto-balance to optimal**, **worker presets** (§18), and **logistics auto-routing** (§40). These remove *clerical* effort without removing *strategic* choice.

**Why automation improves the late game:**
- It **changes the verb** (Pillar 6): early labor play is "assign workers"; late labor play becomes "decide *what to automate*" — a new, higher-altitude decision, freeing citizens for new frontiers (research, new districts).
- It **sheds tedium as the source of tedium (scale) appears** — turning the micromanagement risk into a *progression reward* the player feels they earned ("I've graduated from hands-on labor to running a system").
- The labor-vs-capital sidegrade keeps even the automated late game full of tradeoffs rather than collapsing into "everything's automatic, nothing to decide."

---

## 52. The Meaningful Worker Decisions (the explicit answer)

How the player makes weighty labor decisions — every one a tradeoff (Pillar 4), most of them *slow-moving* (so: meaningful, not fiddly):

1. **Grow vs. produce** — invest this turn in housing/happiness (more future labor) or in production now?
2. **Spread vs. concentrate** — staff many buildings to `optimal`, or a few to `max`? (§46)
3. **Triage under scarcity** — when short, which buildings get the workers? (§47)
4. **Workforce composition** — how many citizens to educate, into which specializations, and *when* (lead time)? (§49)
5. **Happiness vs. expansion** — grow output by raising happiness (→ more workers via growth) or by building more? (§48)
6. **Stability vs. flexibility** — protect crew *experience* by keeping workers in their roles, or re-task them to a new need (costing re-training)? Note: this is about *roles*, not building positions — moving buildings is free (§50).
7. **Labor vs. capital** — automate a building (spend energy/advanced goods) or keep staffing it with people? (§51)
8. **Research vs. production** — pull workers into the Lab for RP/tech, or keep them making goods? (§22)

**The through-line:** labor decisions are *frequent in attention but infrequent in action* — you're often *thinking* about your workforce, but you only *act* when re-optimizing. That ratio (high thought, low clicks) is the definition of "interesting but not tedious."

---

## 53. Anti-Tedium Architecture (synthesis)

The specific mechanisms guaranteeing the labor axis stays light, gathered in one place (the checklist for the implementation/balancing passes):

| Mechanism | Kills which tedium |
|---|---|
| Aggregate pool, no named individuals | Per-colonist tracking/spreadsheet hell |
| Set-and-forget assignment | Constant re-assignment churn |
| Worker-attached experience; re-tasking *roles* (not moving buildings) costs skill (§50) | Pointless *assignment* churn — while keeping layout rearrangement free (F1) |
| One unified Workforce Skill vector (§49–50), a few coarse specialization types | Two overlapping labor systems + deep per-citizen skill management (F6) |
| Happiness as one high-impact lever (§48) | Per-citizen mood micromanagement |
| Education as a *pipeline* you set (§49) | Micromanaging individual training |
| Bulk tools / presets / auto-balance (§18, §51) | Repetitive multi-click allocation |
| Automation sheds labor as you scale (§51) | Late-game management explosion (Risk 5) |
| Organic growth with levers (§45) | Clicking "hire" per citizen |

**The result:** citizens stay *valuable* (scarce, strategically allocated, the gate to progression) while management stays *calm* (aggregate, stable, increasingly automated) — satisfying both halves of the brief and protecting Pillars 1, 4, and 8 simultaneously.

---

# Part 7 — Progression & Eras

> This part consolidates the per-era notes scattered across §14 (loop cadence), §25 (bottleneck migration), §42 (spatial deepening), and §49 (specialization) into one coherent spec. It is the concrete expression of **Pillar 6** ("depth through new mechanics, not bigger numbers") and the engine of the long-term loop (§14). Aligned to the resolved **~10–20h / ~2–3h-per-era** pacing (§31 Q4).

## 54. Progression Philosophy: Eras Are New Lenses, Not New Multipliers

The trap every idle/builder falls into is **progression-as-inflation**: each tier just multiplies the last. We reject that explicitly. Our rule:

> **Each era introduces one new headline *mechanic* — a new verb, a new constraint, a new system — that forces the player to re-think the city they already built.**

A new multiplier is exciting once and then invisible. A new *mechanic* re-opens the entire optimization space: when chains arrive, your whole layout is suddenly suboptimal; when energy arrives, your whole production web needs rebalancing. **The fun of advancing isn't "now my numbers are bigger" — it's "now I have a new problem to solve with everything I own."** That "re-solve the existing city" moment (§14) is the single richest, most repeatable source of engagement in the game, and it is *only* possible because mechanics — not multipliers — gate progress.

Three structural commitments make this real:
1. **One headline mechanic per era** (below) — never just stat bumps.
2. **The binding constraint shifts each era** (§25) — you're always solving a *different* problem.
3. **Multi-condition advancement gates** (§55) — you can't grind one resource to skip ahead; advancing means engaging *all* the systems.

---

## 55. The Era Advancement Gate (the anti-grind mechanism)

Advancing eras is **global** (the whole city evolves at once) and gated by an **Advancement Project** — a special, one-time build that becomes available only when a *basket* of conditions is met, drawing from every system:

**Flexible "core + any-N" gate *(revised per review F4)*** — to avoid homogenizing every run into "invest in everything," the gate is a **small required core plus a choose-N-of-many menu**, so a *specialist* can advance through their own strengths:

```
Advancement Project (e.g. "Charter the Town"):
  REQUIRED core (small, universal):
    • the era's prerequisite Advancement tech
    • the project's resource basket (one-time build cost)
  PLUS  any N of M  secondary conditions (you pick which):
    • Population ≥ threshold              (Society lean satisfies this)
    • A key production rate/stockpile     (Industry lean)
    • A connected/served city milestone   (Logistics lean)
    • A tech-depth milestone              (Science lean)
    • A resilience/stability milestone    (Resilience lean)
  → meet core + N secondaries (e.g. any 2 of 5) → build project → era advances
```

**Why core + any-N (not all-conditions, and not single-resource):**
- A **single-resource** gate invites a degenerate one-track grind (Risk 3). But requiring **all** systems (the original design) **homogenizes runs and punishes specialization** — directly undercutting the five-playstyle promise (this was review finding F4). **Core + any-N** threads the needle: everyone does a little (the core prevents pure one-track play), but a Logistician can advance via logistics milestones, a Scientist via tech depth, etc. — *specialization is viable, not blocked.*
- It's **legible** (the project panel shows the core + the menu with your progress) and **flexible** (progress conditions in any order; lean into your strengths).
- It creates a satisfying **milestone moment** — a deliberate, earned build with a celebratory beat and a visible **aesthetic evolution** of the city (calm, number-free reinforcement, Goal 1).

**Advancing never invalidates your city** — existing buildings keep working; the new era *adds* possibilities (and re-contextualizes old layouts), it doesn't reset them. (Resetting is the *opt-in* prestige system, future.)

---

## 56. The Six Eras

Each era below is specified as an implementation-ready block: **unlock gate · headline mechanic · supporting additions · new buildings · new resources/threats · binding constraint · player goal · pacing · aesthetic.**

### Era 1 — Primitive Settlement  *(the tutorial era)*
- **Unlock:** start of game.
- **Headline mechanic:** **Automation of gathering** — the active→idle transition (Loop 0, §13). You hand-gather the first resources, build your first extractor, and watch it produce *for* you. This single arc teaches the entire core loop.
- **Supporting:** terrain/node placement basics (§35); the Build→inventory→place flow (§17/§19).
- **New buildings:** Lumber Camp, Quarry, Forager's Hut, a basic Stockpile, first Tent (housing seed).
- **Resources/threats:** Wood, Stone, Grain (raw tier only). No real threats yet (onboarding stays calm).
- **Binding constraint:** raw resource throughput ("I need more hands/extractors").
- **Spatial hook from minute one *(applied per review F5):*** even here, placement *matters immediately* — extractors must sit on/near terrain nodes (§35) and have a small **gathering radius**, so the very first decision ("where do I put the Lumber Camp?") teaches that *location* is real. The differentiator is felt in the first few minutes, not deferred to Town.
- **Player goal:** "Get the city producing on its own and house my first citizens."
- **Pacing:** fastest era (~20–40 min) — frequent unlocks, immediate cause-and-effect, core fantasy delivered in the first 60 seconds.
- **Aesthetic:** a few huts on bare land.

### Era 2 — Village  *(the labor axis awakens)*
- **Unlock:** automate basic extraction + reach a small population + build first housing.
- **Headline mechanic:** **Citizens, Housing & Happiness** (Part 6) — buildings now need *workers*; population grows from housing + food + happiness; the second optimization axis switches on.
- **Supporting:** **adjacency bonuses** (§36) come into force as a *real puzzle* now — including the first **nuisance** penalties (keep the Sawmill away from homes) and input adjacency (Sawmill beside Forest). *(Front-loaded per review F5:)* by end of Village the player is already solving genuine placement tradeoffs (terrain + nuisance + adjacency), so the spatial differentiator is established *before* Town's chains/roads, not introduced by them.
- **New buildings:** House, Farm, Sawmill, Well, Market (first happiness/service), Lumber/Stone refiners.
- **Resources/threats:** first secondary resources (Planks, Flour, Bread); gentle first threats (a poor harvest → telegraphed food dip) — and resilience prep (e.g. a Granary) already *reduces* that dip, teaching F7's "preparedness pays" from the start.
- **Binding constraint:** **labor** (buildings idle for want of citizens).
- **Player goal:** "Grow a happy, productive population and learn to place buildings well."
- **Pacing:** ~2 h. Introduces the Manage window in earnest.
- **Aesthetic:** a tidy hamlet with little walking citizens.

### Era 3 — Town  *(the connected supply web)*
- **Unlock:** population threshold + steady secondary-resource flow + first research tech + (spatial) a small district.
- **Headline mechanic:** **Production Chains + Roads/Warehouses + Districts** (§23, §39, §40, §37) — the economy becomes a *multi-step, connected supply web*; goods must be routed; clustering forms districts.
- **Supporting:** the Research loop matures (RP → tech, §22); emergent districts (§37); storage-as-network (§39).
- **New buildings:** Toolworks, Warehouse, Road, Library (research), Carpenter (Furniture), Brickworks, upgraded housing.
- **Resources/threats:** Tools, Bricks, Furniture, RP; threats broaden (a supply-line disruption, minor unrest if happiness lags).
- **Binding constraint:** **refined throughput + land** (chains starve; nowhere to build → expand/densify).
- **Player goal:** "Build efficient supply chains and connect a real city."
- **Pacing:** ~2–3 h. The first big "re-solve your layout" moment when roads/chains arrive.
- **Aesthetic:** roads, warehouses, distinct quarters emerging.

### Era 4 — Industrial City  *(scale, throughput & stakes)*
- **Unlock:** population + a chain producing an advanced good + key tech (e.g. Metallurgy) + a sized Production district.
- **Headline mechanic:** **Energy & Logistics Capacity** (§40, §22) — power becomes a real-time throughput resource; routes gain capacity limits and can congest; upkeep grows heavy.
- **Supporting:** **specialization** matures (Engineers required, §49); threats *intensify* per the era curve (resource crises, pollution-driven unhappiness, bigger telegraphed events); opt-in permanent-loss difficulty becomes meaningful.
- **New buildings:** Smelter, Machine Shop, Power Plant (+nuisance), Rail/Depot, School/University (Engineers), Foundry.
- **Resources/threats:** Metal, Machines, Components, Energy; significant threats (brownouts if power<demand, congestion, pollution unrest) — all telegraphed/recoverable.
- **Binding constraint:** **logistics + energy** (can't move or power it all).
- **Player goal:** "Industrialize without choking your city on its own congestion and pollution."
- **Pacing:** ~3 h. The complexity peak of manual management — which sets up automation as relief.
- **Aesthetic:** smokestacks, rail, dense industry separated from greener housing.

### Era 5 — Modern City  *(livability at scale + automation begins)*
- **Unlock:** advanced-good production + tech (e.g. Electricity/Logistics) + a stability/happiness threshold + serviced districts.
- **Headline mechanic:** **Services, Quality-of-Life & Automation onset** — advanced civic services (health, education, leisure) keep a *large* population happy; **automation** begins shedding labor (§51), changing the verb from "assign workers" to "decide what to automate."
- **Supporting:** management QoL unlocks (auto-balance, presets); advanced threats (the city's scale is itself the challenge); specialization deepens (Scholars/experts).
- **New buildings:** Clinic, College, Park/Plaza, Factory (automated tiers), Transit hub, Components/Electronics plant.
- **Resources/threats:** Electronics, advanced luxuries, higher-tier RP; advanced threats (large-scale unrest, infrastructure failure — telegraphed/recoverable).
- **Binding constraint:** **balance & stability** (happiness, resilience, upkeep at scale).
- **Player goal:** "Run a large, livable, increasingly self-managing city."
- **Pacing:** ~3 h. Tedium *falls* here by design as automation arrives (Risk 5 payoff).
- **Aesthetic:** a clean modern skyline, transit, green civic spaces.

### Era 6 — Technological Civilization  *(mastery & the prestige gateway)*
- **Unlock:** sustained advanced economy + capstone tech + a fully serviced, stable city.
- **Headline mechanic:** **Mastery — Wonders, Full Automation & the Prestige gateway** — unique **Wonder** buildings (single high-stakes placements with global effects), near-total production automation, and grand-scale layout optimization. This era *hands off to Prestige* (future system): the optional reset that grants permanent meta-bonuses + run modifiers for replay.
- **Supporting:** end-game optimization toys; the deepest tech; the highest opt-in threats.
- **New buildings:** Wonders (e.g. Research Nexus, Grand Exchange), fully automated mega-production, advanced power (clean/fusion sidegrades).
- **Resources/threats:** capstone resources; the most demanding (opt-in) threats; the "soft" win is a fully optimized, humming civilization.
- **Binding constraint:** **grand-scale efficiency** (perfecting the whole system) → then **prestige meta-progression**.
- **Player goal:** "Perfect the civilization — then choose to prestige for a stronger, varied next run."
- **Pacing:** the open-ended tail; the first arc *completes* here (~10–20h total), prestige extends it indefinitely.
- **Aesthetic:** a gleaming, mostly-automated metropolis with landmark Wonders.

---

## 57. Pacing & the Complexity Curve

- **Per-era length climbs then opens out:** Settlement (~30 min) → Village/Town/Industrial/Modern (~2–3 h each) → Tech Civ (open-ended tail). Total first arc **~10–20 h** (§31 Q4).
- **Mechanic introduction is staggered, never stacked:** exactly *one* headline system per era, so the player masters each before the next arrives (Pillar 7 — simple surface, progressive depth). Supporting additions are minor by comparison.
- **The complexity curve rises to Industrial, then *falls*:** manual-management load peaks at Industrial City (the most moving parts), and Modern City's automation deliberately *reduces* it — a designed exhale (Risk 5). Progression should feel like *mastering* more, not *juggling* more.
- **Threats scale with eras:** gentle in Village, real in Town, sharp (and opt-in-lethal) by Industrial+, matching the player's growing capability so stakes track competence (Pillar 3 charter).
- **Always a visible next goal:** the Advancement Project checklist (§55) plus the perpetual bottleneck (§25/§13) guarantee the player can always see what they're working toward — the engine of "just one more" without any timer.

---

## 58. How Progression Avoids Becoming Repetitive (the explicit answer)

Seven layered defenses, most-important first:

1. **One new *mechanic* per era, not a multiplier** (§54) — each era changes *what you do*, not just *how much*. The headline mechanics (automation → labor → chains/logistics → energy → services/automation → mastery) are genuinely different verbs.
2. **The binding constraint shifts every era** (§25) — raw → labor → throughput/land → logistics/energy → stability → grand efficiency. You are perpetually solving a *new* problem, never a bigger copy of the old one.
3. **Each new mechanic re-opens the existing city** (§14/§42) — advancing makes your current layout suboptimal in an *interesting* way, so you re-solve a puzzle you already own rather than starting fresh or repeating.
4. **New resource chains + new threats per era** (§23, §30) — qualitatively new content (new bottlenecks, new ripples, new hazards), not recolored old content.
5. **Multi-condition advancement gates** (§55) — force engagement with *all* systems, preventing the one-track grind that makes progression feel like repetition.
6. **Sidegrades & alternate recipes** (§23, §51) — "how do I make/power/staff this" keeps changing, so even within an era the optimal play evolves.
7. **Prestige (future) varies the replay** — meta-bonuses + run modifiers ensure the *next* arc isn't a carbon copy of the first.

**The one-line guarantee:** the game never asks you to do the same thing again at a larger scale — it asks you to do a *new* thing with the city you've built, every couple of hours, for the whole arc.

---

## 59. Handoff to Prestige (forward note, not designed yet)

Era 6 is built to *hand off* to a **Prestige** system (Future Expansion). The architecture supports it cleanly: because progression is gated by Advancement Projects and tracked as a global era state, a prestige reset simply (a) banks a meta-currency based on the run's achievements, (b) resets the city/eras, and (c) applies permanent bonuses + optional run modifiers (new map/biome, challenge mutators). **No part of the era system needs redesign to add prestige** — it is intentionally additive (scope/architecture goal). Full design deferred to the Future Expansion pass.

---

# Part 8 — The Technology Tree

> Research spends **RP** (flow-only, produced by research buildings that consume labor + refined goods, §22) to unlock buildings, production improvements, QoL, automation, and new mechanics. Tech also gates era advancement (§55). This part defines the *structure* of that tree — and its central job is to be **non-linear, full of meaningful forks, and supportive of distinct playstyles** without ever betraying the relaxing core.

## 60. Tech Tree Philosophy: A Web of Prioritization, Not a Ladder

A linear tech tree is just progression-as-inflation wearing a flowchart (the §54 trap again): if there's one path, "research" is merely "wait for the next number." The brief rightly forbids it.

But the *opposite* extreme — a 4X-style tree of harsh mutually-exclusive locks — fights our calm pillar: punishing a cozy player for a "wrong" tech choice creates exactly the anxiety we've banned (Pillar 3). So we steer between them:

> **Branching comes primarily from *prioritization under scarcity* (which good thing first?), reinforced by a *few* genuine keystone forks that create build identity — and every fork is a *sidegrade*, never a trap.**

This gives us three layers of meaningful choice:
1. **Soft branching (the bulk):** RP is scarce and the tree is wide, so *order and emphasis* matter enormously even when most nodes are eventually reachable. Choosing to rush Logistics before Industry *defines your mid-game* even if you'll get both eventually.
2. **Hard branching (a few keystones):** a small number of mutually-exclusive forks (§65) that commit you to a *style* (e.g. Automation vs. Artisan) — these can't all be had in one run, creating real identity and replay value.
3. **Web synergies (cross-branch):** powerful nodes that need prerequisites from *two* branches (§66), so the graph is a genuine web, rewarding hybrids.

The result is a tree where decisions are **weighty but never punishing** — the relaxing-optimizer sweet spot.

---

## 61. RP Economy & Cost Structure (recap + tree-specific rules)

- **RP is a flow, spent immediately** on nodes (§22) — you don't hoard a giant RP pile; you steer a *rate* into a queue. This makes "how much of my economy do I devote to research vs. production" a continuous tradeoff (Pillar 4).
- **Node cost rises by tier** and nodes are **era-gated** (an Industrial node is invisible/locked until the Industrial era) — so the tree *unfolds* with progression (additive, matches §56).
- **(Later eras) tiered RP:** basic research (any Scholar) vs. *advanced* research (requires higher-tier specialists/universities, §49). This ties the tree to workforce composition — late tech requires *developing people*, not just spending — and gives RP itself the role-over-value distinctness of other resources (§21).
- **RP scarcity is the soft-branching engine:** because you can never afford everything *now*, every era you pick what to unlock first — and that prioritization *is* the meaningful decision, even before any hard fork.

---

## 62. Tree Architecture: Branches, Tiers, and the DAG

The tree is a **directed acyclic graph (DAG)** organized into **five thematic branches** running in parallel, each subdivided by **era tiers**:

```
            SETTLEMENT ── VILLAGE ── TOWN ── INDUSTRIAL ── MODERN ── TECH CIV   (era tiers →)
 INDUSTRY     ●─────────────●──────────●────────●───────────●─────────●
 SOCIETY      ●─────────────●──────────●────────●───────────●─────────●
 LOGISTICS              (─)─●──────────●────────●───────────●─────────●
 SCIENCE      ●─────────────●──────────●────────●───────────●─────────●
 RESILIENCE                       (─)──●────────●───────────●─────────●
                 │            │          ╲      ╱
              prereqs are a DAG: nodes have 1–2 parents, many children,
              and some nodes require parents from TWO branches (§66 synergies)
```

- **Five branches** (§63): **Industry, Society, Logistics, Science, Resilience.** Each rewards a distinct playstyle.
- **Era tiers:** a branch only reveals its next tier when you reach the matching era — so the visible tree stays small and legible early (Pillar 7), and grows as you do.
- **DAG, not a line:** most nodes have one or two prerequisites and unlock several children, so there are always *multiple* valid next picks — the structural definition of non-linear.
- **Keystone nodes** sit at tier boundaries; the era's *headline mechanic* (chains, energy, etc., §56) is unlocked by a keystone, putting it on the critical path but letting the player choose *when* and *with what supporting techs around it*.

---

## 63. The Five Branches (each rewards a playstyle)

Example nodes are illustrative; the *branch identity* is the design.

### 🏭 Industry — *the Industrialist* (tall, dense, capital-intensive)
Production efficiency, refining, factories, and automation.
- *Example nodes:* Improved Sawmilling (alt recipe), Blast Furnace (new building), Assembly Lines (automation), Mass Production (output/recipe), Heavy Industry (advanced buildings).
- **Rewards the playstyle of:** maximizing output per lot/worker, leaning into automation (labor→capital), running a compact production powerhouse. *"My city is a machine."*

### 🏘️ Society — *the Populist* (people-first, happiness-driven)
Population, housing density, happiness, services, education/specialization.
- *Example nodes:* Apartment Housing (density), Public Markets (happiness), Schooling (specialization), Healthcare, Cultural Works (luxuries/wonders).
- **Rewards the playstyle of:** a large, very happy, fast-growing population (happiness → growth → *more workers*, §48) and a deep specialist workforce. *"My people are my engine."*

### 🚚 Logistics — *the Logistician* (wide, sprawling, connected)
Storage, roads, transport capacity, warehouses, routing.
- *Example nodes:* Warehouse Networks (range/capacity), Paved Roads (throughput), Rail (capacity), Cold Storage (caps), Distribution Hubs (auto-routing QoL).
- **Rewards the playstyle of:** spreading across the whole map to exploit distant terrain/nodes, mastering flow, building a far-flung but perfectly connected city. *"My city is a network."*

### 🔬 Science — *the Scientist* (fast progression, tech-rush)
RP generation, advanced unlocks, "research about research," meta-efficiencies.
- *Example nodes:* Libraries→Universities (RP rate), Research Methods (cheaper nodes), Advanced RP (tiered research), Lab Automation, capstone mechanic unlocks.
- **Rewards the playstyle of:** investing early in an RP engine to reach era mechanics and keystones *faster* than a balanced player, snowballing through the tree. *"I win by knowing more, sooner."*

### 🛡️ Resilience — *the Survivalist* (stakes-on, robust)
Threat mitigation, reserves, repair, redundancy, defenses (pairs with opt-in higher-difficulty threats).
- *Example nodes:* Granaries (food buffer), Early Warning (longer threat telegraph), Reinforced Structures (less/no permanent loss), Rapid Repair, Emergency Reserves.
- **Rewards the playstyle of:** running higher threat difficulty for bigger rewards, building a city that shrugs off crises, turning the resilience loop (§11) into a strength. *"Bring on the storm."*
- **Valuable even at default difficulty *(applied per review F7):*** default threats never destroy anything permanently, but they *do* cause meaningful **temporary disruption** — production downtime, efficiency hits, happiness dips, recovery lag. Resilience tech **measurably reduces that disruption** (shorter downtime, smaller dips, faster recovery, bigger buffers). So preparedness pays off for *every* player, not just the high-difficulty minority — the branch and the whole resilience sub-loop (§11) earn their keep across the entire audience. Difficulty scales the *stakes* (temporary vs. permanent loss); resilience's *relevance* is universal.

**Why five branches:** they give the tree *direction-ful* choices — investing RP isn't "advance the line," it's "lean toward who I want to be." A player feels their city developing a personality, which is both a fresh optimization layer and an identity/fantasy payoff.

**These are *viable* specializations, not just flavor *(per review F4).*** Because era advancement uses a **core + any-N gate** (§55) — not "develop every system" — a player can lean *hard* into one or two branches and still progress through their own strengths. Combined with deepened keystones (§65), an Industrialist run and a Logistician run *play* meaningfully differently (different bottlenecks, different city shapes, different decisions), not merely "unlock things in a different order." Real divergence is a deliberate design investment, not an emergent accident.

---

## 64. Node Types (what research unlocks)

Covering the brief's list — and deliberately weighting toward *qualitative* unlocks over flat multipliers (Pillar 6):

| Node type | What it does | Example | Why it's more than "bigger numbers" |
|---|---|---|---|
| **Building unlock** | Adds a building to the Build catalog | Blast Furnace, University | New capability, new placement puzzle |
| **Production improvement** | New/alternate **recipe** or efficiency | "Metal from Scrap"; "Charcoal smelting" | Favors *sidegrades/new recipes* (§23) over flat % — changes *how* you produce |
| **QoL feature** | Removes friction, never strategy | Auto-balance, blueprint copy, new overlay | Sheds tedium (Risk 5) as a *reward* |
| **Automation** | Reduces/eliminates labor for a process | Assembly Lines, auto-routing | Changes the verb (labor→capital, §51) |
| **New mechanic (keystone)** | Unlocks an era headline system | Chains, Energy, Districts, Specialization | The big "re-solve your city" moments (§54) |

**Design rule:** when a node *is* a flat multiplier, it should be **paired with or gated behind a qualitative change**, so research never degenerates into a wall of "+10%" buttons. Most nodes should change *what you can do or how you do it*, not merely *how much*.

---

## 65. Keystone Forks (the genuine build-identity choices)

A curated set of **mutually-exclusive** forks where you pick one of two philosophies and **can't have both this run**. These are the **primary engine of genuine playstyle divergence** — *(scope deliberately increased per review F4, which flagged that a mere "handful of sidegrades" was too thin to carry the five-playstyle/replayability promise).*

**Cadence (deepened):** roughly **one keystone fork per branch per major era from Town onward** (≈ a dozen-plus across a run, not a handful), and each fork is **branch-defining** — it changes how that branch's whole system behaves, not just a local stat. The goal: by mid-game your accumulated fork choices make your city *structurally* distinct from another player's.

Illustrative forks (each now with broader, system-level consequences):
- **Automation ⟷ Artisan Tradition** (Industry): the entire production model becomes capital/energy-driven & scalable *or* skilled-labor-driven, happier, and higher-margin-per-worker. Reshapes economy, labor, *and* nuisance management.
- **Sprawl ⟷ Density** (Logistics/space): cheap wide expansion + logistics mastery *or* high-rise density + compact efficiency. Changes how the *whole map* is used.
- **Self-Reliance ⟷ Trade** (Economy, → future Trade): deep internal chains & resilience *or* import/export specialization with external dependency.
- **Hardened ⟷ Adaptive** (Resilience): resist threats (prevent loss) *or* recover fast (absorb-and-rebound) — two whole philosophies of crisis response.
- **Generalist ⟷ Specialist workforce** (Society): a broadly-skilled flexible labor pool *or* deep experts that excel narrowly (ties to §49–50).

**Why deepened-but-still-sidegrade:** *zero* exclusives flattens identity; *all-punishing* exclusives create anxiety (anti-Pillar-3). The fix for F4 isn't to make forks *harsh* — it's to make them *more numerous and more consequential* while keeping **both sides balanced sidegrades**, so runs genuinely diverge, no single run gets everything (replay), and no player ever feels they "ruined" their game.

---

## 66. Cross-Branch Synergies (what makes it a web)

The most powerful nodes require prerequisites from **two different branches**, so the tree genuinely interconnects rather than running as five parallel lines:

- *Industry + Logistics* → **Automated Factories** (need both assembly tech and routing).
- *Society + Science* → **Research Universities** (educated population + advanced research).
- *Logistics + Resilience* → **Strategic Reserves** (storage networks + emergency systems).
- *Industry + Society* → **Worker Welfare** (efficient industry that stays happy).

**Why cross-branch nodes matter:** they reward *hybrid* builds and make pure single-branch play hit a ceiling, so the optimal path is a *personalized blend* — which both deepens the prioritization puzzle (§60) and ensures two players who both "go Industry" still diverge based on their second branch. The web, not the branch, is the real decision space.

---

## 67. How the Tree Avoids Linearity & Encourages Playstyles (synthesis)

**Non-linearity comes from:**
1. **Five parallel branches** + a **DAG** of prereqs → always multiple valid next picks (§62).
2. **RP scarcity** → you must *prioritize*; order and emphasis define your run even when most nodes are eventually reachable (§60–61).
3. **Keystone forks** → a few hard, mutually-exclusive commitments (§65).
4. **Cross-branch synergies** → the best path is a personalized blend, not a line (§66).

**Distinct playstyles come from:**
- Each branch *is* a playstyle (Industrialist / Populist / Logistician / Scientist / Survivalist, §63) — leaning into one shapes how your whole city plays.
- Keystone forks crystallize that lean into committed identity (§65).
- Because branches interact with the *other* systems differently (Industry leans on the spatial/energy game, Society on happiness/labor, Logistics on the map, etc.), a tech lean changes *which part of the game you're primarily optimizing* — different *fun*, not just different bonuses.
- **Prestige (future)** lets you deliberately try a different lean each run, with meta-bonuses encouraging experimentation (Long-Term Goal: "experiment with different strategies").

**The guarantee:** there is no single "best path." There's the path that fits the city *you* want to build — and a few hours later, a keystone fork that makes it unmistakably yours.

---

## 68. Calm-Safe Branching (no anxiety by design)

Because branching could easily reintroduce stress, explicit guardrails:
- **Keystone forks are sidegrades**, never strict upgrades — no pick is "wrong" (Pillar 3).
- **Soft branches are eventually completable** within a run, so a mis-prioritization costs *time/order*, not viability — a recoverable optimization, not a ruined save.
- **Respec / re-choose** is available across runs via **prestige**, and optionally mid-run at a steep RP/resource cost — so curiosity is never permanently penalized.
- **The tree is legible** (node-graph view, §20 Gap 4 / §17): every node shows cost, prereqs, and exact effect on hover (Pillar 5) — no blind picks.

---

## 69. UI & Open Note

- **Surface:** the tech tree is a **node-graph view** reachable from the Build window now, **architected to graduate into its own 4th window** if it earns the space (§20 Gap 4). Branches render as labeled lanes; era tiers as columns; on-hover detail panel; current research highlighted.
- **Keystone-fork hardness (✅ confirmed — senior-dev review):** **mutually-exclusive within a run, freely re-choosable via prestige.** This gives real per-run build identity (F4) and replay value while never permanently punishing curiosity (Pillar 3). An *optional* steep mid-run respec may be offered for the impatient, but the default expectation is "commit this run, experiment next run."

---

# Part 9 — Long-Term Engagement

> The first arc is ~10–20h (§57). This part designs the systems that carry players to *dozens or hundreds* of hours — **achievements, statistics, optimization goals, challenges, city expansion, replayability** — and, per the brief, deliberately leaves **prestige undesigned** while building the **hooks that make prestige trivial to add later** (§77).

## 70. Engagement Philosophy: Pull, Not Pressure

Most "retention systems" are pressure machines: daily-login guilt, FOMO timers, grind-gates, manipulative streaks. Every one of those would **violate our core pillars** (Calm, §Pillar 3; Respect the Player's Time, §Pillar 8). We refuse them.

> **Our retention comes from *pull* — the player's own desire to optimize, complete, and experiment — never from *pressure* to avoid loss.** Engagement systems exist to *surface* and *reward* goals the optimizer-brain already wants, not to manufacture obligation.

Concrete consequences:
- **No FOMO.** Nothing is permanently missable by being away (no expiring daily rewards that punish absence). Optional time-bounded content (if any) is *bonus*, never the main path.
- **No grind-gates.** Long-term systems reward *clever* play (efficiency, discovery), not *repetitive* play (do the same thing N times).
- **Everything is opt-in.** Achievements, challenges, and ratings are there for those who want them and invisible-enough for those who don't (Pillar 7 — simple surface).
- **The fantasy is the reward.** "I made this run beautifully" (Goal 1) is the engine; these systems just give it *measurable, celebratable* form.

This stance is also a *market differentiator*: a cozy game that genuinely respects your time, in a genre full of dark patterns.

**Structurally guaranteed by the no-monetization decision (senior-dev review):** because the game is **free and sells nothing** (§3), there is *no commercial incentive* to manufacture pressure — no ads to serve, no IAP to push, no engagement metric to juice. "Pull, not pressure" is therefore not merely a discipline we must hold against business temptation; it is enforced by the absence of a business model. This is the safest possible footing for the calm pillars (3 & 8).

---

## 71. The Statistics & Event Backbone (build this first)

Before the player-facing systems: **statistics is not just a feature, it's the measurement layer everything else reads from.** Achievements, optimization goals, the city rating, challenges, *and* future prestige all need to know "what happened." So we build a clean **event/stat-tracking backbone** early.

**What it tracks (per run + lifetime aggregate):**
- **Production:** rates over time, totals produced/consumed per resource, peak throughput, efficiency (% of buildings at optimal staffing, idle-worker time).
- **City:** peak population, happiness over time, district count/sizes, footprint, land used vs. expanded, pollution/nuisance.
- **Progression:** time per era, tech nodes unlocked, advancement-project completion times.
- **Resilience:** threats faced/weathered, losses (if opt-in difficulty), recovery times.
- **Player-facing surfacing:** graphs and breakdowns in the Manage window (the "future-friendly graphs" promised in §18), plus an end-of-run / milestone summary.

**Why build it first (architecture):** retrofitting analytics into a shipped game is painful. A robust, event-sourced stats layer from day one means achievements/challenges/ratings/prestige are all *queries over the same data* — additive, no rework (scope/architecture goal). It also directly serves Pillar 5 (legibility) and the data-loving Cozy Optimizer / Systems Tourist.

**Why players love it:** stats turn optimization into a *visible, improvable* pursuit. "My Tools throughput is up 30% from last era" is its own reward for our audience — self-set goals fall out of good data for free.

---

## 72. Achievements

Designed as **meaningful goals that teach and reward optimization**, never "tap 10,000 times" chores. Four categories:

| Category | Purpose | Examples | Why it's good (not a chore) |
|---|---|---|---|
| **Milestone** | Guide & celebrate the arc | Reach each era; first automation; first Wonder | Onboards; marks real progress |
| **Mastery** | Reward optimization | Run a district at 100% efficiency; reach Modern under a pollution cap; 90% happiness at 200 pop | Pushes *clever* play — the core fun, made into a target |
| **Discovery** | Reward experimentation | Use every recipe; build every building; trigger every alt-recipe sidegrade | Encourages trying the breadth of systems (Long-Term Goal) |
| **Challenge** | Reward constraint play | Complete challenge modifiers (§74) | Bridges to the challenge system; high-skill prestige |

**Design rules:** no stressful/time-pressure achievements on the main path (any speed/efficiency ones live in opt-in challenge mode); every achievement is *legible* (you can see the goal and progress); achievements **grant abstract reward tokens** (see §77) so the system is prestige-ready from the start.

**Why achievements work here:** for the Systems Tourist they're a completion map of the whole design; for everyone they convert latent optimization goals into explicit, celebratable ones — *pull*, not pressure.

---

## 73. Optimization Goals & the City Rating

This is the heart of long-term engagement for the **Cozy Optimizer** — the "perfect it" content.

**The City Rating:** a single, legible **composite score** for your city, computed from a few weighted, *traceable* factors:
- **Efficiency** (output per worker/lot; % buildings at optimal),
- **Happiness** (population well-being),
- **Resilience** (threat-readiness, reserves).

*(The fuzzy "elegance" factor was **cut** per review F8: any compactness/footprint measure would penalize the legitimate sprawl/Logistician playstyle (§63) and isn't cleanly traceable. The three factors above are all concrete and playstyle-neutral — which matters for an audience that only chases scores it can read and trace.)*

The rating updates live and breaks down on tap (Pillar 5) so the player always sees *why* it's what it is and *what would raise it*. It is the calm, single-player version of a high score: a number that means "how beautifully does my city run?" — directly operationalizing Experience Goal 1.

**Optimization Contracts (game-suggested goals):** optional objectives the game surfaces — "produce 50 Tools/min," "house 200 at 90% happiness," "weather a Tier-3 storm with zero loss" — with token rewards. They give players who *want* direction a steady stream of targets; players who prefer self-direction ignore them.

**Why this is the engine of mastery hours:** it gives the inexhaustible layout-optimization loop (Goal 3) a *measurable* payoff without forcing it. The rating + contracts mean there's always a visible "next % to chase," which is "just one more" (Goal 2) extended across the whole post-arc game — and the rating is the obvious input a future prestige system rewards.

---

## 74. Challenges (run modifiers)

Structured replay via **opt-in run modifiers** that change the *rules*, forcing new strategies:

- **Constraint challenges:** limited land, no automation, single-resource start, low happiness cap, no expansion.
- **Threat challenges:** harsh/frequent threats, opt-in permanent loss (§Q2), "survive the storm season."
- **Efficiency challenges:** reach an era under a building/time/pollution budget.
- **Biome challenges:** start on a hostile/unusual map (desert, archipelago) with different terrain math (§35).
- **(Optional, low-pressure) Seeded weekly:** a shared seed + modifier set for those who enjoy comparing — *bonus, never FOMO* (no expiring rewards; the seed is just a fun fixed puzzle).

**Why challenges multiply hours:** they recombine the existing systems into new puzzles cheaply (huge content-per-effort ratio), and each modifier pushes a *different* tech branch / playstyle (§63) to the fore — so challenges are where players who've "solved" the base game go to be surprised again. Crucially, they reuse one **run-modifier architecture** that prestige run-mutators will later share (§77).

---

## 75. City Expansion (long-term spatial room)

The board must never simply "fill up and end." Expansion gives the spatial game room to keep growing — *qualitatively*, not just more identical lots:

- **Land expansion** (within a map): spend escalating resources to open new lots (§24/§35) — the baseline growth valve.
- **New regions / biomes within a city:** expanding reveals *new terrain types* (forest → hills → wetlands → coast), each with its own resource nodes and adjacency/amenity rules (§35). Expansion thus delivers *new optimization puzzles*, not just space — staying true to Pillar 6.
- **Larger late-game maps & districts:** higher eras unlock bigger footprints and more district capacity, matching the automation that makes managing them feasible (§51).
- **(Future) Multiple connected cities / city network:** flagged as a Future Expansion item; the architecture (per-city state, global meta) is kept additive so it slots in without redesign.

**Why this matters for retention:** without expansion room, optimization terminates when the map is full. With *qualitative* expansion (new biomes/terrain), the spatial puzzle keeps renewing — the differentiator (Pillar 2) stays alive for hundreds of hours.

---

## 76. Replayability

The synthesis of what makes a *new* run feel fresh rather than repeated:

1. **Varied / procedural maps** — different terrain, node distribution, and biomes each start, so the opening spatial puzzle (§35) is always new. *(The map generator must support seeds/variety — also a prestige hook.)*
2. **Tech-branch divergence & keystone forks** (§63, §65) — Industrialist vs. Populist vs. Logistician runs *play* differently, not just look different.
3. **Challenge modifiers** (§74) — change the rules for a deliberately different experience.
4. **Self-set optimization targets** (§73) — beat your own City Rating / era times.
5. **Biome-specific maps** (§75) — different terrain math demands different strategies.
6. **Prestige (future)** — the capstone replay driver, scaffolded by everything here (§77).

**Why replay is where the hundreds of hours live:** the first arc is finite by design (~10–20h). Replay × map variety × playstyle divergence × challenges = an open-ended tail *even before prestige*. Prestige then multiplies it.

---

## 77. Prestige-Readiness: Hooks We Build Now (without designing prestige)

Per the brief, we do **not** design prestige here — but we ensure adding it later is *additive, not a rewrite*. These already-designed systems are the scaffolding:

| Hook (built now) | How it prepares prestige |
|---|---|
| **Stats/event backbone** (§71) | Prestige scoring is just another *query over existing run data* — no new tracking needed |
| **Achievements grant abstract tokens** (§72) | Tokens can later be redeemed against a prestige meta-tree; the reward plumbing already exists |
| **City Rating composite score** (§73) | The natural *input* a prestige reset rewards ("bank meta-currency ∝ rating") |
| **Run-modifier architecture** (§74) | Prestige *run-mutators* (new map, challenge perks) reuse the same modifier system |
| **Seeded/varied map generator** (§76) | Prestige resets onto fresh maps trivially |
| **Tech branches & keystone forks** (§63/§65) | The obvious place to hang permanent meta-upgrades & cross-run respec |
| **Clean global era state** (§59) | A prestige reset is a clean checkpoint operation, not a tangle |
| **Reserved meta-currency slot in the save schema** (§Save pass) | Adding prestige needs **no save migration** |

**The explicit design instruction for now:** every engagement system above should **emit/track an abstract "meta-contribution" value** (from rating, achievements, run difficulty) into the stats backbone — *unused today*, but the exact signal a future prestige layer will convert into meta-currency. We are laying the pipe without turning on the water.

**What we deliberately leave open (for the Future Expansion pass):** what resets vs. persists, the meta-currency's spend options, the prestige multiplier curve, and run-mutator rewards. None of these affect the systems above — that's the whole point.

---

## 78. Engagement by Audience & Time Horizon (synthesis)

| Horizon | What pulls the player back | Primary system |
|---|---|---|
| **Minutes** | Resolve the current bottleneck | Heartbeat loop (§13) |
| **Hours** | Reach the next era / unlock | Progression + tech (§56, §63) |
| **First arc (~10–20h)** | Complete the era arc; raise City Rating | Progression + optimization goals (§73) |
| **Dozens of hours** | 100% achievements; master challenges; perfect the rating | Achievements, challenges, stats (§72, §74, §71) |
| **Hundreds of hours** | New maps/biomes, playstyle divergence, prestige | Replayability + (future) prestige (§76, §77) |

| Audience | Their long-term hook |
|---|---|
| **Cozy Optimizer** (primary) | City Rating + endless layout perfection + new biomes |
| **Systems Tourist** | Achievement completion + challenge mastery + tech-branch experimentation |
| **Idle Snacker** | Gentle achievement goals + offline progress + low-pressure check-ins |

**The guarantee:** at every time scale there's a *pull* — a visible, optional, optimization-flavored reason to take one more action — and never a *pressure* that punishes you for closing the game. That is calm retention.

---

# Part 10 — Extensibility Architecture

> This part is for the *implementation* team. It does **not** design the future features (prestige, weather, seasons, disasters, quests, decorations, trade routes, multiple cities, biome generation, offline progression, mod support). It specifies how to build the **core** so that each can be added later as an *addition*, not a *rewrite*. The insight driving it: that diverse-looking list actually reduces to a **small set of shared patterns** — build those patterns well and most of the list becomes "register a new module" or "add a data file."

## 79. Architecture Philosophy: Additive by Construction

> **The core is built so that new features are *added at the edges* — as data, components, subscribers, and modifiers — never by editing the systems already in place.** (The Open/Closed Principle, applied to a game.)

Three tests every core system must pass:
1. **The data test:** can new content (a building, resource, recipe, tech, terrain, event) be added by writing a *data definition*, with no new code? → enables decorations, biomes, trade goods, and mods.
2. **The subscriber test:** can a new *behavior* (a quest tracker, a weather effect, an analytics hook) be added by *subscribing* to existing events, without touching the emitters? → enables quests, weather, achievements.
3. **The reset test:** can the current run be *torn down and rebuilt* (new map, preserved meta-progress) cleanly? → enables prestige and multiple cities.

If a proposed core design fails any of these, it's the wrong design. The seven principles below are how we pass all three.

---

## 80. Principle 1 — Data-Driven Content (the #1 enabler)

**Everything that is "content" is defined as data, not code:** buildings (§33 schema is already this), resources, recipes, tech nodes, terrain/biome types, threats/events, decorations, achievements. A **content registry** loads these definitions at startup (and, later, from mod folders).

```
ContentRegistry {
  resources[], buildings[], recipes[], techNodes[],
  terrainTypes[], eventTypes[], achievements[] …
}   // pure data; the engine interprets it, nothing is hardcoded
```

- **Reference content by string ID**, never by hardcoded enum/branch. Logic reads "what does this definition say," not "if building == Sawmill."
- **Enables directly:** new buildings, **decorations** (just a building def with an amenity effect and no producer), **biome/terrain** types, **trade goods**, and — because mods are *just additional data folders* — the foundation of **mod support** with zero engine changes.

**Why this is #1:** the single most common reason games need "major redesigns" is content baked into code. Data-driven content means ~half the future list ships as data files.

---

## 81. Principle 2 — Composition Over Inheritance (entities as components)

Buildings/entities are **compositions of components**, not a class hierarchy:

```
Entity = { id, position, def, components: [ ... ] }
Components: Producer, Consumer, Storage, Housing, ServiceAura,
            Workforce, Damageable, Decorative, TradePartner, PowerNode …
```

- A **decoration** = entity with `ServiceAura` (amenity) and no `Producer`. A **disaster-damaged** building = any entity that gains `Damageable` state. A **trade post** = entity with a `TradePartner` component. A **power plant** = `Producer` + `PowerNode`.
- New behavior = **new component + system**, bolted onto existing entities without touching them.

**Why:** inheritance trees ("Building → ProductionBuilding → AutomatedFactory…") calcify and force rewrites when a feature cross-cuts the hierarchy (disasters affect *all* entity types; trade affects *some*). Composition makes future features **opt-in per entity** via data.

---

## 82. Principle 3 — Deterministic, Headless Simulation Core

The simulation is a **pure, deterministic, tick-based core, fully decoupled from rendering/UI:**

```
nextState = simulate(state, inputs, dt)   // no rendering, no wall-clock, no randomness except via a seeded RNG
```

- **Deterministic** (seeded RNG, no `Date.now()` inside the sim) and **headless** (runs with no UI).
- **The UI is a reactive view** over sim state; it dispatches *intents* (place building, assign worker) and renders *state* — it never *is* the state (reinforces §16).

**Why this unlocks three future features at once:**
- **Offline progression** = run the *same* `simulate()` fast-forward over elapsed ticks on load. No separate "offline math" to write and keep in sync (a classic source of bugs/redesigns).
- **Prestige** = discard the run-state, start a fresh sim instance with preserved meta — clean because the sim is self-contained.
- **Multiple cities** = run multiple sim instances; nothing is a global singleton.
- Bonus: determinism makes the game **testable** and **replayable** (seeded challenge runs, §74).

---

## 83. Principle 4 — Event Bus + the "Global System" Plugin Pattern

Systems communicate through a **central event bus**, not direct calls:

```
bus.emit(BuildingPlaced, …)  bus.emit(ResourceProduced, …)
bus.emit(EraAdvanced, …)     bus.emit(ThreatTriggered, …)
```

New behavior **subscribes**; emitters never change. On top of this, define **one standard interface for "global systems"** — modules that observe and influence the world without being entities:

```
GlobalSystem { onTick(clock), subscribes:[events], pushesModifiers(), emits:[events] }
```

- **Weather, Seasons, Disasters, Quests, Trade** are all *global systems*: they read the clock, subscribe to events, push modifiers (§84), and emit their own events. Adding one = **registering a new module** that implements the interface — no edits to the economy, city, or citizen systems.
- **Quests/achievements** are pure subscribers over the stats/event stream (§71) — they read, they never modify the core.
- The **threat framework** (Pillar 3 charter) is already this pattern; **disasters and weather are the same system at different intensities/cadences** — strong continuity, not new architecture.

**Why:** the event bus + global-system interface is the *single unifying mechanism* that turns "add a major feature" into "implement an interface and register it."

---

## 84. Principle 5 — The Modifier Stack (why "global effect" features are free)

Every computed number — production rate, happiness, growth rate, threat frequency, storage cap — is produced by **applying an ordered stack of modifiers** contributed by many sources:

```
finalRate = base ▷ apply(adjacency) ▷ apply(tech) ▷ apply(happiness)
                 ▷ apply(weather) ▷ apply(season) ▷ apply(prestige) ▷ apply(challenge)
```

- Sources **push modifiers onto the stack**; the calculation formula **never changes** when a new source appears.
- **Weather** ("−20% farm output during drought"), **Seasons** ("winter slows growth"), **Prestige** ("+10% all production"), **Challenges** ("−50% land"), **Disasters** ("this district disabled") are *all just modifier contributors*.

**Why this is quietly the most important principle for our genre:** an idle/builder accretes "things that change the numbers" forever. If those features each edited the core formula, every one would risk a redesign. With a modifier stack, **the entire category of future "global effect" features is additive by default** — and it keeps effects **legible/traceable** (the stack *is* the §18 "why is this number what it is" breakdown). It also enforces Pillar 5 for free.

---

## 85. Principle 6 — Layered State + Versioned, Additive Saves

State is partitioned into **nested layers by lifetime**, which is what makes prestige and multiple cities clean:

```
MetaState   // persists across EVERYTHING (prestige resets don't touch it):
            //   unlocks, meta-currency [reserved], achievements, settings, lifetime stats
  └ WorldState   // the current world (one today; a container for many cities later)
      └ CityState (run-state)   // map, resources, buildings, era — RESET on prestige
          └ EntityState         // per-building/per-citizen-pool
```

- **Prestige** = clear `CityState`, keep `MetaState` (the "reset test", §79). The reserved `meta-currency` slot (promised in §77) lives here **now, unused**.
- **Multiple cities** = `WorldState` holds an array of `CityState`; the sim already runs per-instance (§82).
- **Saves are versioned and forward-compatible:** every save carries a schema version; loaders **ignore unknown fields** and **default missing ones**, with a migration step for breaking changes. **Reserve optional slots now** (meta-currency, season/weather state, quest log) so adding those features needs **no migration**.

**Why:** save-format rigidity is the other classic forcer of redesigns. Layered lifetimes + additive versioning means future features slot into reserved space instead of forcing a save break.

---

## 86. Principle 7 — Clock & Spatial Services (first-class, queryable)

Two services that future features lean on heavily, built once and shared:

- **Simulation Clock:** a single authoritative time source driving ticks; supports pause, variable speed, and **fast-forward** (the mechanism offline progression reuses, §82). *Time is a value passed into `simulate()`, never `Date.now()` scattered through code.* → **seasons** (time-of-year), **weather cycles**, scheduled **events/quests** all read the clock.
- **Spatial Service:** the grid (§35) exposed as a **queryable** API — neighbors, radius, connectivity, region membership. → **adjacency, logistics, disasters** (area effects), **biome regions**, **decorations** (amenity radius) all call the same service; **multiple cities** = multiple grid instances.

**Why:** these are the shared substrates time-based and space-based features need. Building them as clean services once means weather/seasons/disasters/biomes don't each reinvent time and space.

---

## 87. Future-Feature Readiness Map

Each future feature, the architecture that carries it, and what we **reserve/do now** so it's additive:

| Future feature | Carried by (principle) | What we do *now* |
|---|---|---|
| **Prestige** | Layered state (§85) + headless sim (§82) + stats (§71) | Reserve meta-currency slot; emit meta-contribution signal (§77) |
| **Weather** | Global-system (§83) + modifier stack (§84) + clock (§86) | Threat framework already fits; reserve weather-state slot |
| **Seasons** | Clock (§86) + modifier stack (§84) | Clock exposes time-of-year; reserve season-state slot |
| **Disasters** | Global-system (§83) + `Damageable` component (§81) + spatial (§86) | Same as threats (charter); entities support damage state |
| **Quests** | Event bus subscriber (§83) + stats (§71) | Generic objective+reward framework (Optimization Contracts §73 is the seed) |
| **Decorations** | Data-driven (§80) + `ServiceAura` (§81) | Ships as building defs; amenity-radius already exists |
| **Trade routes** | Global-system (§83) + `TradePartner` (§81) + Gold slot (§22) | Resource transactions via common interface; Gold reserved |
| **Multiple cities** | Per-instance sim (§82) + `WorldState` (§85) | No global singletons; World is already a container |
| **Biome generation** | Data-driven terrain (§80) + seeded generator (§82) | Map = generated data from a seed; terrain types as data |
| **Offline progression** | Headless deterministic sim (§82) + clock fast-forward (§86) | Sim runs with no UI; designed in detail next pass |
| **Mod support** | Data-driven registry (§80) + event-bus API (§83) | Content is data + string IDs; expose a stable hook API later |

**Read this table as the contract:** none of these features should ever require editing the economy, citizen, building, or progression *systems* — only adding data, components, subscribers, or modifiers at the edges.

---

## 88. What to Build Now vs. Defer (guardrails for the implementation team)

To get extensibility without over-engineering the MVP:

**Build now (cheap if early, expensive to retrofit):**
- Data-driven content registry + string IDs (§80).
- Component-based entities (§81).
- Deterministic headless sim separated from UI (§82).
- Event bus (§83).
- Modifier stack for all computed numbers (§84).
- Layered state + versioned saves with reserved slots (§85).
- Clock and spatial services (§86).
- Stats/event backbone (§71).

**Defer (but leave the seams):**
- The actual mod-loading pipeline & public API surface (just keep content data-driven so it's *ready*).
- Multi-city world UI (keep sim per-instance so it's *possible*).
- The global-system *implementations* for weather/seasons/disasters (the *interface* exists; threats are the first instance).
- Prestige mechanics (the state layering + reserved slot + meta-signal exist; the rules don't).

**The one-line guardrail:** *build the **seams** now (interfaces, data-driving, layering, reserved slots), defer the **features** — adding a future system should mean filling a seam, never cutting a new one.*

**Anti-over-engineering caveat:** these are *structural* patterns that are cheap when adopted early and ruinous to retrofit — they are worth it. We do **not** pre-build speculative *features*, abstract beyond these seven principles, or add indirection without a named future feature that needs it (every pattern above maps to specific items on the brief's list). Extensibility, not architecture astronautics.

---

# Part 11 — Internal Design Review

> **Reviewer's framing:** I'm reviewing this GDD as a lead designer would review a colleague's — looking for what will *actually* hurt the player experience and the game's longevity, not for things to praise. The vision is coherent and the systems are unusually well-interlocked. But coherence on paper hides several real problems: one outright internal contradiction, two balance landmines, a strategic identity question, and some complexity that doesn't earn its keep. Findings are ranked by severity. Each gives the **problem**, **why it hurts long-term engagement**, and a **recommendation** with its engagement payoff.

## 89. Overall Assessment

**Strengths (briefly, so the rest can be critical):** the economy-routes-through-space thesis is genuinely differentiated; the "depth via new mechanics per era" doctrine is the right answer to idle-genre staleness; the calm-but-stakes threat charter is disciplined; the architecture is sound.

**The core worry:** the design is *systemically ambitious* — many deep, interlocking systems. That's its appeal and its biggest risk. Several findings below are the same underlying tension surfacing in different places: **we keep adding depth, and depth has a cost the doc sometimes waves away** (complexity, onboarding time, balance fragility, and occasionally fighting our own pillars). A lead's job is to make sure every system *earns* its weight. Several don't yet.

---

## 90. Critical Findings (must-fix — these undermine the core experience)

### F1 — Veterancy directly punishes the game's central joy (rearranging) ⚠ highest priority
**Problem:** §50 makes building veterancy reset (or slow) when you relocate a building — deliberately, to discourage churn and reward stability. But the **single most-promoted pleasure in this game is rearranging your city for better layouts** (Experience Goal 3, Pillar 2, the entire spatial differentiator). So veterancy *penalizes the exact behavior we want to maximize.* A player who falls in love with layout optimization — our *primary* audience, the Cozy Optimizer — is mechanically punished for engaging with our headline feature. This is an internal contradiction, not a tuning issue.
**Why it hurts long-term engagement:** it creates a silent tax on experimentation. Over dozens of hours, players learn "don't move things" — which kills the inexhaustible layout-optimization loop that's supposed to *be* the long-term content. We'd be training players out of our best retention mechanic.
**Recommendation:** **veterancy attaches to the building and moves *with* it** — relocating preserves accumulated experience (the crew moves too). Get the anti-tedium incentive from elsewhere: veterancy should reward *keeping a building staffed/running over time*, not *keeping it in one spot*. Optionally, a tiny one-time "re-setup" dip on move (minutes, not a reset) if some friction is desired.
**Engagement payoff:** removes the tax on our core fun, so the layout loop stays infinitely re-engageable — which is precisely where the "hundreds of hours" live.

### F2 — Genre identity drift: we call it "idle," but we designed an *active optimization* game
**Problem:** the brief and inspirations (Cookie Clicker, A Dark Room) frame this as an **idle** game, and we kept the label. But across ten passes the design has become a **deep active management/optimization sim**: spatial puzzles, citizen assignment, chain balancing, logistics — all require *attention*. The "idle" component (capped offline catch-up, §31 Q4) is now minor. The actual fun is active. We never honestly reconciled this.
**Why it hurts long-term engagement:** mismatched expectations are a top churn cause. The **Idle Snacker** (our secondary audience) will arrive expecting passive Cookie-Clicker progression and find a game that *demands* engagement to be fun — and bounce. Meanwhile we may under-build the active-game polish because we're still telling ourselves it's "idle." Worse, the offline promise may underdeliver: *what does the player actually do passively?* The doc never answers.
**Recommendation:** **make the call and align the whole doc.** My recommendation: own it as a **"cozy optimization city-builder with idle-friendly pacing"** — active-first, idle-respectful — and stop calling it an idle game. Then either (a) accept the Idle Snacker as a lighter-touch audience served by offline catch-up + low-pressure sessions, or (b) deliberately strengthen a genuine passive loop. This is a strategic decision, flagged for you below.
**Engagement payoff:** honest positioning attracts the audience that will actually *stay* (optimizers), and prevents the worst review-killer: "this isn't what it said it was."

### F3 — Happiness is a compounding global multiplier — a balance landmine
**Problem:** §48 gives happiness **two** major effects at once: population growth *and* a global worker-efficiency multiplier. Concentrating two big levers in one stat creates (a) a likely **dominant strategy** ("always invest in happiness — it multiplies *everything*"), violating Pillar 4, and (b) a **feedback-loop risk**: happiness → efficiency → output → afford luxuries → more happiness (runaway up) or the inverse (spiral down). We floored the *population* spiral (§24) but not the *efficiency* one.
**Why it hurts long-term engagement:** a dominant strategy collapses the rich decision space into "max happiness first," and the game gets *solved* — the death of an optimization game's longevity (Risk 3). A runaway loop trivializes the mid-game; a spiral frustrates. Either way the "perpetually almost balanced" target (§29) breaks.
**Recommendation:** **decouple and dampen.** Let happiness drive *growth* strongly (its natural role) but make its *efficiency* effect either (a) mild and **threshold-based** (e.g., bands: unhappy −/content neutral/thriving small +) rather than linear-uncapped, or (b) removed in favor of happiness gating *population* (more workers) so it scales output *indirectly* via labor, not via a multiplier on top of labor. Avoid happiness feeding back into the resources that raise happiness without a strong damper.
**Engagement payoff:** keeps happiness *a* lever among several rather than *the* lever, preserving the competing-tradeoffs that make optimization re-playable for hundreds of hours.

### F4 — The "five playstyles" are partly an illusion, and the advancement gate makes it worse
**Problem:** §63 sells five tech branches as five playstyles, but §55's **multi-condition advancement gate** *requires* population + economy + tech + spatial development to progress. So every player must invest broadly in all branches to advance — which **homogenizes runs** and undercuts the very divergence §63 promises. The only *real* divergence is the handful of keystone sidegrades (§65), which is thin material for "structurally different playstyles over hundreds of hours." The doc contradicts itself: "engage all systems to advance" vs. "specialize into a playstyle."
**Why it hurts long-term engagement:** replayability is a headline retention pillar (§76), and it leans heavily on playstyle divergence. If every run is "invest in everything, slightly different order," replays feel same-y and the hundreds-of-hours promise weakens.
**Recommendation:** pick a lane and commit. Either (a) **make advancement flexible** — "meet any 3 of 5 conditions," or weight conditions so a specialist can advance by excelling in their lane — so specialization is *viable*, not punished; **and** (b) **deepen the keystones** into branch-defining identities (more of them, with broader consequences) so a Logistician run genuinely *plays* differently, not just unlocks differently. Accept that real divergence costs more design than five branch labels.
**Engagement payoff:** genuine strategic divergence is what turns one 15-hour arc into five distinct ones — the difference between "I replayed it" and "I 200-houred it."

---

## 91. Significant Findings (should-fix — these erode the experience or the promise)

### F5 — The spatial hook (our differentiator) arrives too late
**Problem:** in Settlement and most of Village (~first 2.5h), the spatial layer is thin — just light adjacency. Logistics/chains/districts (where space truly bites) start at Town. So for the opening hours the game reads like a flat idle game, and our #1 differentiator is nearly invisible exactly when first impressions form.
**Why it hurts long-term engagement:** players decide whether to invest in the first 30–60 minutes. If the hook (space matters) isn't *felt* early, we lose people before the depth arrives — and we lose the framing that this is a *spatial* game.
**Recommendation:** seed meaningful placement from minute ~10: make Village adjacency a *real* puzzle (terrain + nuisance + a simple "gathering radius" so location matters), and/or compress Settlement→Village so chains/roads arrive sooner. Give an early, legible "placement paid off" moment.
**Engagement payoff:** front-loads the differentiator, converting more new players into invested ones and correctly framing the whole experience.

### F6 — Late-game complexity vs. the minimalist promise; three overlapping labor sub-systems
**Problem:** by Modern era the player juggles ~19 resources + RP + energy + happiness + land + citizens, with **three** labor sub-systems (specialization, education, veterancy), **two** separate "flow" constraints (logistics capacity *and* energy throughput), districts, threats, and a 5-branch tree. "Minimalist" is then only skin-deep — the *aesthetic* is clean but the *systemic load* is heavy. That breaks the accessibility promise (Pillar 7) and the casual-player goal.
**Why it hurts long-term engagement:** complexity creep is the quiet killer of cozy games — the audience that came to *relax* drowns, and churns in the mid-late game (the exact window we need them to stay for).
**Recommendation:** **audit each system for whether it earns its weight, and prune.** Specific candidates: (1) **merge veterancy into specialization** (one progression vector for labor quality, not two—also helps F1); (2) **collapse "logistics capacity" and "energy" into one throughput concept** or stagger them far apart so they're never both novel at once; (3) ensure automation (§51) *aggressively* removes systems from active attention as promised, not just labor counts. Every system kept must justify itself against "does a relaxing player need this?"
**Engagement payoff:** protecting accessibility keeps the primary audience aboard through the late game, which is where lifetime hours accumulate.

### F7 — Resilience is low-value for the default (cozy) audience, yet costs a lot of design
**Problem:** at default difficulty threats are fully recoverable (no real loss), so investing in the **Resilience branch** and much of the threat/reserve system is near-pointless for the majority who play default. We've spent a whole tech branch and a core sub-loop (§11) on content that mainly pays off at opt-in high difficulty — a minority.
**Why it hurts long-term engagement:** designed content that most players have no reason to engage is wasted effort *and* makes the tree feel padded (a branch you can ignore signals "this branch is a trap").
**Recommendation:** give resilience value *even when nothing is permanently lost*: at default, threats should cause meaningful **temporary disruption** (downtime, efficiency hits, happiness dips) that resilience tech **measurably reduces** — so preparedness is worthwhile for everyone, just not life-or-death. Scale the *stakes*, not the *relevance*.
**Engagement payoff:** makes a fifth of the tech tree and a whole sub-loop matter to all players, increasing the meaningful decision surface across the whole audience.

---

## 92. Minor Findings (polish / watch-items)

- **F8 — The "elegance" rating is too fuzzy. ✅ RESOLVED (cut).** §73's City Rating used a vague "elegance" factor; per the senior-dev review it has been **removed** (City Rating = efficiency + happiness + resilience). A compactness metric would have penalized the sprawl/Logistician playstyle and isn't cleanly traceable. *Engagement:* optimizers only chase scores they can *read and trace*.
- **F9 — Inventory friction vs. the "Buy & Place" shortcut.** Purchase≠placement (§17) adds a step to every acquisition; the QoL shortcut (§17) partly negates the inventory concept. If most players use the shortcut, inventory is friction without payoff. *Recommendation:* clarify inventory's real job (planning buffer / bulk-buy) and make buy-and-place the smooth default; keep inventory for when it adds value. *Engagement:* removes repeated friction (anti-tedium) while keeping the design hinge where it earns its keep.
- **F10 — Intra-era repetition is under-addressed.** The anti-repetition story is all *cross-era*; within a ~2–3h era the "spot bottleneck → resolve" loop could stale before the next mechanic lands. *Recommendation:* ensure each era ships multiple bottleneck types + optimization contracts to stay fresh for its full length. *Engagement:* prevents mid-era boredom dips that cause session-ending churn.
- **F11 — "Empty space is sometimes optimal" may be hollow.** §41 claims leaving lots empty can be best, but a park/decoration is usually a strictly better use than nothing. *Recommendation:* either give density itself a cost (so empty buffers are genuinely optimal) or drop the claim; don't promise depth that isn't there. *Engagement:* honesty in the spatial puzzle; avoid a "trap" non-decision.
- **F12 — Quantity-suppression may frustrate the "buy lots of stuff" pleasure.** The escalating cost curve (§28) pushes efficiency over quantity — good for our thesis, but idle-adjacent players *enjoy* mass-buying. Over-suppressing it could feel restrictive. *Recommendation:* tune so quantity stays *viable and satisfying* up to a point; let efficiency be *better*, not *mandatory*. *Engagement:* preserves a satisfying growth fantasy alongside the optimization one.

---

## 93. Cross-Cutting Theme & Recommended Priority

**The recurring theme:** *every finding is a place where added depth fought a pillar.* Veterancy vs. rearranging (F1), systems vs. accessibility (F6), branch depth vs. broad-advancement (F4), happiness power vs. no-dominant-strategy (F3). The design's ambition is real, but the next phase should be **subtractive and reconciling**, not additive. The best thing we can do for long-term engagement now is *cut and sharpen*, not *add*.

**Recommended action order:**
1. **F1 (veterancy)** — fix the contradiction; cheap and unambiguous.
2. **F2 (genre identity)** — strategic; everything downstream (marketing, audience, offline scope) depends on it. *Needs your decision.*
3. **F3 (happiness)** — balance landmine; fix before any balancing pass.
4. **F4 (playstyles vs. gate)** — reconcile; protects the replayability promise.
5. **F6 (complexity prune)** — audit/merge labor + flow systems.
6. **F5, F7** — onboarding and resilience-value.
7. **F8–F12** — polish during implementation.

**The one-line review verdict:** *a genuinely differentiated, well-architected design that is currently carrying more systems than its calm-accessible vision can hold — the path to longevity is to resolve the self-contradictions (F1, F4) and prune toward the pillars, not to build more.*

---

## 94. Review Actions Tracker

| ID | Finding | Severity | Status |
|---|---|---|---|
| F1 | Veterancy punishes rearranging | Critical | ✅ **APPLIED** — skill is worker-attached; relocation no longer penalized (§44, §49–50, §53) |
| F2 | "Idle" identity drift | Critical | ✅ **RESOLVED** — repositioned as *cozy optimization builder, active-first* (subtitle, §1, §3) |
| F3 | Happiness compounding multiplier | Critical | ✅ **APPLIED** — happiness = growth gate + *mild banded* efficiency, loop damped (§22, §28, §48) |
| F4 | Illusory playstyles vs. advancement gate | Critical | ✅ **APPLIED** — gate is *core + any-N*; keystones deepened (§55, §63, §65) |
| F5 | Spatial hook arrives too late | Significant | ✅ **APPLIED** — placement matters from minute one (node radius in Settlement; nuisance/adjacency puzzle in Village) (§56) |
| F6 | Late-game complexity / 3 labor systems | Significant | ✅ **APPLIED** — labor merged to one Workforce Skill vector; energy on the logistics network, staggered (§40, §44, §49–50) |
| F7 | Resilience low-value at default | Significant | ✅ **APPLIED** — default threats cause temporary disruption that resilience measurably reduces (§56, §63) |
| F8 | "Elegance" rating too fuzzy | Minor | ✅ **RESOLVED** — cut from City Rating (§73) |
| F9–F12 | Polish items (inventory friction, intra-era variety, empty-space, quantity-suppression) | Minor | ⏳ Watch / implement-time |

---

## Appendix A — Design Decisions Log (Foundation pass)

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Split progress into economy + space rather than one number | Core differentiator; gives idle players an optimization board | 1, 2 |
| Purchase puts buildings in inventory, not active | Separates economic from spatial decisions; makes space matter | 2, 4 |
| Calm baseline punctuated by telegraphed, recoverable crises ("weather, not war") | Adds stakes/excitement and tension-and-release without betraying calm; resolves the stakeless-vs-stressful tension | 3, 8 |
| Threat Design Charter (telegraphed, recoverable, absence-safe, solvable-with-built-systems, player-paced, rhythmic) | Hard gate that keeps threats exciting rather than punishing; protects the cozy audience | 3, 8 |
| Threats stress the economy + space layers (not a separate minigame) | Makes crises deepen the core loop and reward prior optimization | 1, 2 |
| Peaceful/relaxed difficulty mode from day one | Guarantees a no-threat floor for the primary audience; player-paced intensity | 3, 7 |
| Citizens as scarce, assignable resource | Second optimization axis interacting with placement | 1, 4 |
| New mechanic per era, not bigger numbers | Defeats idle-genre novelty ceiling | 6, 7 |
| Layered/on-demand information | Resolves minimalism-vs-legibility tension | 5, 7 |
| Build GDD incrementally | Manages scope risk; keeps systems additive | (process) |

### Core Gameplay Loop pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Reframe loop from linear chain to nested engine of 5 sub-loops | Chains go stale into "bigger numbers"; engines create standing tradeoffs | 1, 4, 6 |
| A single "marginal-investment decision" at the loop's center | Makes optimization the connective tissue, not a final step | 1, 4 |
| Every productive loop must have a brake (negative feedback) | Brakes are where meaningful decisions live; prevent runaway growth | 4, 6 |
| Shifting binding constraint (resource→land→labor→logistics→stability) | Primary anti-"bigger numbers" mechanism; defeats dominant-strategy risk | 6; mitigates Risk 3 |
| Loop 0: active manual gather bootstraps the economy | Fixes the cold-start gap; delivers core fantasy in <60s | 7; fixes W2 |
| Three explicit loop timescales (minute / session / era) | Gives sessions shape; serves both snackers and long-haul players | 7, 8; fixes W10 |
| Era gates are new *verbs/mechanics*, not multipliers | A new verb re-opens the whole optimization space; multipliers don't | 6 |
| Threats integrated as a 5th sub-loop scaling with city size | Stakes rise with growth without twitch pressure; growth stays interesting | 3; fixes W8 |
| Population is a loop (housing+happiness), not a one-time assign | Activates the second optimization axis continuously | 1, 4; fixes W7 |

### Core Windows / UI pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| One persistent HUD frame + three swappable canvases | Carries global state so each window stays focused; core minimalism trick | 5, 7; mitigates Risk 4 |
| Windows map 1:1 onto loop verbs (Build=buy/research, Manage=assign, City=place) | Clear mental model; each screen has exactly one job | 7 |
| Shared "Select → inspect → act" grammar across all windows | Learn once, works everywhere | 7 |
| Progressive disclosure as the answer to minimalism-vs-legibility | Show the right layer at the right time, not less info | 5; mitigates Risk 4 |
| Net production-delta preview before buying | Turns blind purchases into informed decisions | 4, 5 |
| Resource contribution breakdown (trace any number to its cause) | Makes legibility literal; the key Manage feature | 5 |
| Live adjacency/bonus preview while placing | Makes the spatial loop legible; without it placement is guesswork | 2, 5 |
| Free/cheap relocation + blueprint planning mode | Keeps the board a playground, not a punishment for early mistakes | 2, 3; serves Goal 3 |
| Overlays (adjacency/logistics/happiness) instead of permanent labels | Rich spatial info on demand without clutter | 5; mitigates Risk 4 |
| Deep cross-window links (jump-to-building, jump-to-prereq) | Stops the three windows feeling siloed; surfaces cross-loop couplings | mitigates Risk 1 |
| Worker assignment in BOTH Manage (bulk) and City (contextual), synced | Two mental modes, one verb | 7 |
| Progressive window reveal during onboarding | Don't show all 3 windows on minute one | 7 |
| HUD as single source of truth for telegraphed threats | One canonical place + contextual echoes = legible, not noisy | 3, 5 |

### Resource Economy pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Resources defined by *role/behavior*, not value | The anti-"another currency" spine; 10 resources stay distinct | 6 |
| Tier behaviors: primary=bulky/flow, secondary=storage-dense, advanced=logistics-hungry, luxury=pure sink, special=rule-breaking | Each tier interacts with systems differently | 1, 6 |
| RP is flow-only, made by research buildings consuming labor + refined goods | Research competes with growth (constant tradeoff); answers Part-2 open question | 4, 6 |
| Non-round chain ratios (3:1, 2+1:1…) + branch-and-reconverge | Imperfect ratios + interconnection make allocation a genuine puzzle | 1, 4, 6 |
| Upkeep + citizen consumption as continuous scaling sinks | Structurally prevents runaway hoarding without capping numbers | 4, 6 |
| **Physical goods only — no universal currency** *(Q1 resolved)* | Prevents tiers collapsing into "gold with extra steps" | 6 |
| **Food→Population: continuous; shortage → gradual decline to housing floor (emigration, recoverable)** *(Q3 resolved)* | Strong scaling survival-sink; luxuries become the growth-sink; stays calm-safe | 3, 4, 8 |
| **Opt-in permanent asset loss at high difficulty (rebuild sink); charter amended** *(Q2 resolved)* | Bigger stakes for those who want them; never a whole-city game-over | 3 |
| Refining = storage compression; storage costs land; caps exist | Makes storage a flow decision, not bookkeeping | 1, 2 |
| Logistics (adjacency→roads/hubs→capacity) introduced per era | Welds economy to the spatial board; abstract not fiddly | 2; mitigates Risk 1 |
| Make quantity expensive (escalating cost) / efficiency cheap | Cost curve teaches optimize-over-accumulate | 1, 6 |
| Balance by tuning sinks/brakes, not nerfing outputs | Growth keeps feeling good while staying bounded | 4 |
| **Pacing: idle = capped catch-up buffer; active play drives progress** *(Q4 resolved)* | Rewards return without AFK-to-win; confirms PC-first optimizer cadence | 1, 8 |
| **~10–20h first playthrough, ~2–3h/era; prestige = long tail** *(Q4 resolved)* | Brisk novelty cadence + completable arc; replay via meta-progression | 6 |

### Building & City System pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Hard thesis: "density must cost something" | Makes space-filling a *losing* strategy, arranging the winning one | 1, 2 |
| Shared building anatomy schema | Legible + additive (new buildings = data rows) | 5, 7 |
| Categories each have distinct placement logic (terrain/radius/convergence) | Placement feels varied per type, not one repeated rule | 2, 7 |
| Terrain + finite node slots make each map a unique puzzle | Location becomes a real choice; replayability | 2 |
| Square grid, orthogonal adjacency | Legibility/minimalism over hex's richer-but-noisier adjacency | 5 |
| **Two-sided adjacency (likes *and* dislikes) + diminishing returns** | The core anti-blob mechanic; placement is a tradeoff puzzle | 1, 2, 4 |
| Districts are *emergent* (cluster thresholds), not zoned | Adds a regional scale without UI; rewards organic good play | 2, 7 |
| District bonus escalates but with rising nuisance/logistics cost | Optimal size is a balance point, never "max" | 4, 6 |
| Housing happiness is spatial (services-near / nuisance-far); soft commute | Creates the central production-vs-living tension; no micromanagement | 3, 4 |
| Warehouse = storage + logistics hub (one building, two jobs) | Storage becomes a spatial network decision, not bookkeeping | 2; mitigates Risk 1 |
| Roads occupy connective space, cheap + free to reroute; no vehicle micromanagement | Routing puzzle without sacrificing lots or breaking calm | 2, 3 |
| Spatial system deepens one consideration per era | New layer re-opens optimization of the existing city | 6 |

### Citizen System pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Citizens are an aggregate pool, never named individuals | Kills the #1 colony-sim tedium source; scales to a big city | 8; mitigates Risk 5 |
| Set-and-forget assignment; revisit by choice | No forced churn; high thought / low clicks | 8 |
| Staffing curve {required, optimal, max} with diminishing returns | Makes assignment a real spread-vs-concentrate optimization | 1, 4 |
| Three nested scarcity limits (per-building, housing-global, specialization) | Keeps labor valuable; adds qualitative bottlenecks | 4; §25 |
| Happiness = one legible lever with growth + efficiency effects | High-impact non-spatial scaling path without per-citizen mood mgmt | 1, 4, 8 |
| Organic population growth steered by housing/food/happiness | "Hiring" becomes investment, not clerical clicking; idle-friendly | 8 |
| Specialization (coarse types) via Education with lead time | Workforce *composition* + forward planning; gates progression by *people* | 4, 6 |
| ~~Veterancy accrues at building level~~ → **Experience is worker/role-attached, survives relocation** *(corrected by review F1/F6)* | Anti-tedium for *role* churn without punishing layout rearrangement (our core joy) | 2, 6, 8 |
| Automation = labor→capital/energy *sidegrade* + management QoL | Sheds tedium as scale appears; changes the verb late-game | 6; mitigates Risk 5 |
| Labor decisions: frequent in thought, infrequent in action | The operational definition of "interesting but not tedious" | 1, 4, 8 |

### Progression & Eras pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| One new headline *mechanic* per era, never a multiplier | Eras are new lenses; re-open optimization vs. inflate numbers | 6 |
| Six eras: Settlement→Village→Town→Industrial→Modern→Tech Civ | Each anchors a distinct verb (automate→labor→chains/logistics→energy→services→mastery) | 6 |
| Advancement gate = small required **core + any-N-of-many** secondary conditions *(revised by review F4; was "all systems")* | Prevents one-track grind *and* keeps specialization viable | 4; mitigates Risk 3 |
| Advancing is global and never invalidates the existing city | Re-contextualizes, doesn't reset; resetting is opt-in prestige | 3, 6 |
| Binding constraint shifts each era | You always solve a *new* problem, not a bigger old one | 6; §25 |
| Complexity curve peaks at Industrial, then falls via automation | Designed exhale; mastering more, not juggling more | 7, 8; mitigates Risk 5 |
| Threats scale with eras (gentle→sharp/opt-in-lethal) | Stakes track player competence | 3 |
| Era 6 built as a clean handoff to Prestige (additive) | No redesign needed to add the future meta-loop | (architecture) |

### Technology Tree pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Branching from *prioritization under scarcity* + a few keystone forks (not a ladder, not 4X locks) | Non-linear and meaningful without punishing the cozy player | 4, 6; Pillar 3 |
| Five thematic branches = five playstyles (Industry/Society/Logistics/Science/Resilience) | Investing RP becomes "who do I want to be," not "advance the line" | 1, 4, 6 |
| DAG with era tiers (tree unfolds with progression) | Always multiple valid picks; stays legible early | 6, 7 |
| Node types weighted to qualitative unlocks (recipes/buildings/mechanics) over flat % | Research never degenerates into a wall of "+10%" | 6 |
| Keystone forks **deepened** (~one per branch per era, branch-defining), all *sidegrades* *(scope raised by review F4)* | The primary engine of genuine playstyle divergence; replay; zero "wrong pick" anxiety | 3, 4, 6 |
| Cross-branch synergy nodes (need 2 branches) | Makes it a web; optimal path is a personalized blend | 4, 6 |
| Calm-safe: soft branches completable; respec via prestige; fully legible | Branching adds depth without reintroducing stress | 3, 5 |

### Long-Term Engagement pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Retention via *pull, not pressure* — no FOMO, no grind-gates, all opt-in | Calm retention; a market differentiator vs. dark-pattern idle games | 3, 8 |
| Stats/event backbone built first as the shared measurement layer | Achievements/goals/challenges/prestige are all queries over one dataset | 5; (architecture) |
| Achievements = milestone/mastery/discovery/challenge; reward *clever* not *repetitive* play | Goals that teach optimization, not chores | 1, 7 |
| City Rating composite score (efficiency/happiness/resilience — *elegance cut per F8*), fully traceable | Operationalizes "I made this run beautifully"; the mastery engine; playstyle-neutral | 1, 5 |
| Challenges = opt-in run modifiers reusing one modifier architecture | Huge content-per-effort; pushes different playstyles; prestige-shared tech | 4, 6 |
| City expansion reveals *new biomes/terrain*, not just more lots | Keeps the spatial puzzle renewing; avoids "fill up and end" | 2, 6 |
| Replayability via varied maps + branch divergence + challenges (pre-prestige) | Open-ended tail even before prestige | 6 |
| Prestige left undesigned but fully *scaffolded* (tokens, rating, modifiers, reserved save slot) | Adding prestige later is additive, no rewrite/migration | (architecture) |
| Every engagement system emits an abstract "meta-contribution" signal now (unused) | Lays the prestige pipe without turning on the water | (architecture) |

### Extensibility Architecture pass

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| Additive-by-construction; pass the data/subscriber/reset tests | Future features added at the edges, never by editing core systems | (architecture) |
| Data-driven content registry + string IDs | ~Half the future list ships as data files (decorations, biomes, trade goods, mods) | (architecture) |
| Composition over inheritance (component entities) | Cross-cutting features (disasters/trade/power) bolt on per-entity | (architecture) |
| Deterministic headless sim decoupled from UI | One code path serves offline progression, prestige, multi-city, testing | (architecture) |
| Event bus + standard "global system" interface | Weather/seasons/disasters/quests = register a module, no core edits | (architecture) |
| Modifier stack for ALL computed numbers | Entire category of "global effect" features is additive + stays legible | 5; (architecture) |
| Layered state (Meta/World/City/Entity) + versioned additive saves with reserved slots | Prestige & multi-city are clean; no save migration for future features | (architecture) |
| First-class Clock & Spatial services | Shared substrate for all time-based and space-based features | (architecture) |
| Build the seams now, defer the features; no speculative over-engineering | Extensibility without MVP bloat | (architecture) |

### Review Integration pass (acting on Part 11 findings)

| Decision | Rationale | Pillar(s) served |
|---|---|---|
| **F2:** repositioned as *cozy optimization builder — active-first, idle-friendly*; dropped "idle game" as the identity | Honest positioning attracts the audience that stays; avoids "not what it said" churn | 7 |
| **F1:** Workforce Skill is **worker/role-attached** and survives building relocation | Stops the anti-tedium system from punishing our core joy (rearranging) | 2, 8 |
| **F3:** happiness reworked to **growth-gate + mild banded efficiency**, feedback loop damped | Removes a dominant-strategy/spiral landmine; preserves competing tradeoffs | 4 |
| **F4:** advancement gate → **core + any-N**; **keystone forks deepened** to branch-defining | Makes the five playstyles genuinely viable & divergent; protects replayability | 4, 6 |
| **F6:** **one** unified Workforce Skill vector; energy distributed on the **logistics network** (one flow system), staggered | Cuts overlapping systems; protects the minimalist/accessible promise late-game | 7; mitigates Risk 5 |
| **F5:** spatial hook front-loaded — placement matters from minute one (§56) | Differentiator felt early = better first-impression retention | 2 |
| **F7:** default threats cause temporary disruption that resilience reduces (§56, §63) | Resilience branch + sub-loop matter for *all* players, not just high-difficulty | 3, 4 |

### Production decisions (senior-dev review pass)

| Decision | Rationale |
|---|---|
| **Free, non-monetized game** — no ads, no IAP, no premium | Structurally guarantees "pull not pressure" (§70); no commercial incentive for dark patterns |
| **Web stack (TypeScript / HTML5)** | Best fit for the deterministic headless-sim + data-driven + modding architecture (§80, §82); trivial free web distribution |
| **Clean 2D flat/vector art** | Matches minimalist/legibility pillar; cheap; scales to large cities |
| **v1 = lean vertical slice (Settlement→Town)** | Prove core loop + spatial layer + basic citizens before breadth; matches the review's subtractive verdict |
| **Square grid** (orthogonal adjacency) | Fits rectangular footprints/roads/districts; most legible (§35) |
| **Keystone forks: per-run exclusive, prestige-respec** | Real identity + replay, no permanent-ruin anxiety (§69) |
| **City Rating "elegance" factor cut** (F8) | Avoids penalizing sprawl playstyle; keeps rating fully traceable (§73) |

---

*Review + senior-dev pass complete: **F1–F8 all resolved** (§94); production decisions recorded (free/non-monetized · web TS/HTML5 · clean 2D vector · vertical-slice v1 · square grid · per-run+prestige keystones · elegance cut). Remaining production sections still to write: Balancing Philosophy (consolidated), Save System & Offline Progression, Future Expansion (incl. Prestige), detailed Risk register, consolidated Open Questions, Milestone Roadmap.*
