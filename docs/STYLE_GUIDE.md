# Game Style Guide — Visual, Atmospheric & Presentation Direction

> The single source of truth for **how the game looks, moves, and sounds**. It sits alongside the design docs and governs art, UI, motion, and audio the way [TDD.md](TDD.md) governs architecture.
>
> **Companion documents:** [GDD.md](GDD.md) (design) · [MVP.md](MVP.md) (scope) · [TDD.md](TDD.md) (architecture) · [CLAUDE.md](../CLAUDE.md) (engineering rules).
> **Status:** Living document — v1, established via full art-direction interview.
> **Last updated:** 2026-07-10

---

## 0. The One-Line North Star

> **A calm, precise, premium *instrument* that you happen to run a civilization inside.**

Everything below serves that sentence. When a visual choice is ambiguous, ask: *"Does this make the game feel like a beautifully crafted, legible instrument — or like a cute toy / a busy spreadsheet?"* Choose the instrument.

### The five identity commitments (memorize these)

1. **Clean, not cozy.** "Cozy" describes how the game *plays* (unhurried, absence-safe). The art is **calm-precise**: coolly elegant, restrained, premium. If a choice drifts toward twee / rustic / cutesy, it's wrong.
2. **Warmth through material, not decoration.** The world is warm *paper and clay* — warmth comes from color temperature and craft, never from cartoon charm.
3. **Alive through light and motion, not characters.** No people are ever drawn on the board. The city breathes through flows, pulses, and the crisp rhythm of a system running well.
4. **Legibility is law (Pillar 5).** Every number traceable, every state readable at a glance. Color carries *meaning*; nothing is decorative if it competes with meaning.
5. **The aesthetic is the pipeline.** Everything is built in CSS/SVG/code. Flat geometric vector isn't just the look — it's how the game is *made*.

---

## 1. Visual Keywords

Use these as the vocabulary for prompts, briefs, reviews, and gut-checks.

**Primary:** calm · precise · premium · flat · top-down · warm paper · clay · matte · editorial · crafted instrument · legible · restrained · geometric · tidy.

**Motion & life:** crisp · confident · snappy · humming · flowing · light-and-motion · a machine running beautifully.

**Explicitly NOT:** cute · twee · rustic · cluttered · busy · cartoonish · glossy · neon · gritty · realistic · isometric · hand-drawn-sketchy · cold-corporate.

**Reference one-liner (for AI tools):**
> *"Flat vector, top-down bird's-eye city on warm paper and muted clay, soft long shadows, minimalist premium board-game aesthetic, editorial risograph-poster palette, no people, clean geometric buildings seen from directly above, calm and precise, Monument Valley meets Dorfromantik meets a beautifully designed app."*

---

## 2. Rendering Model (the technical-aesthetic foundation)

| Decision | Choice | Rationale |
|---|---|---|
| **Render style** | **Flat vector / geometric 2D** | Cheapest to produce, scales flawlessly, maximum legibility, native to "clean/premium," fully code-buildable. |
| **Perspective** | **True top-down (bird's-eye, flat)** | Maximum grid & adjacency clarity (Pillar 2), cheapest assets (no height/iso math), perfectly responsive. |
| **Building representation** | **Top-down footprint tile + iconic roof + optional centered glyph** | Identity carried by footprint shape, roof motif, color, and glyph — not height. Grid-native. |
| **Lighting** | **Flat + one fixed soft long shadow** | One sun, never moves. Just enough depth to feel premium; never fights the grid. Atmosphere/telegraphing lives in UI, not lighting. |
| **Grid presence** | **Quiet always-on grid that intensifies on demand** | Hairline seams at rest (always plannable); cells crisp up during placement/overlays. Terrain may slightly overflow cells so the world reads continuous. |
| **Production** | **CSS / SVG / code, mostly self-authored** | Specs below are code tokens (hex, radii, shadows), not illustration briefs. Bespoke SVGs reserved for the few brand-defining icons. |

**Light direction (fixed):** top-left → bottom-right. Every tile and structure casts the *same* shadow. Never vary it.

---

## 3. Color System

The world is **warm paper & clay neutrals**. Vivid **green / amber / red are reserved for status** and must never appear as decorative world color. Exactly **one signature hue** (deep teal) carries brand/action. This reservation is the backbone of legibility — protect it.

> All values are starting tokens (tune by eye). Define them as CSS custom properties; never hardcode a hex in a component.

### 3.1 Warm neutrals — world & paper

| Token | Hex | Use |
|---|---|---|
| `--paper-100` | `#FBF7F0` | Lightest UI paper (panels, HUD sheets) |
| `--paper-200` | `#F5EEE3` | Card / drawer fill |
| `--paper-300` | `#EDE3D3` | World base "card stock" |
| `--lot-fill` | `#E8DCC8` | Empty buildable lot |
| `--clay-400` | `#D8C7AC` | Warm mid / dividers on world |
| `--ink-900` | `#3A322A` | Primary text (warm near-black brown, **not** pure black) |
| `--ink-500` | `#7A6E5E` | Secondary text / muted labels |

**Rule — two paper tiers:** the **world** is warmer/lower-value card (`--paper-300`/`--lot-fill`); the **UI** is lighter, near-white warm paper (`--paper-100`), **always fully opaque**, lifted off the board by shadow. Same material family, different elevation → cohesion *and* guaranteed legibility (solves Risk 4). Never make a panel translucent over terrain.

### 3.2 Terrain (grounded stylized Earth, muted)

| Token | Hex | Notes |
|---|---|---|
| `--forest` | `#7E9070` | **Muted grey-sage** — kept desaturated so it never reads as status-green. |
| `--rock` | `#A29A8E` → `#8C857B` | Warm stone greys. |
| `--water` | `#8FB0B3` | Desaturated dusty teal — distinct from (lighter/greyer than) the signature teal. |
| `--path` | `#C9B79A` | Dirt / early-era paths. |

> ⚠️ **The forest-green trap:** terrain green and status green must never be confused. Terrain forest stays **muted, cool, grey-sage**; status "surplus" green is **brighter and warmer** (§3.4). If in doubt, desaturate the terrain.

### 3.3 Signature hue — Deep Teal / Petrol

| Token | Hex | Use |
|---|---|---|
| `--brand-600` | `#1F6F6B` | Primary actions (Buy button), selection ring, key highlights, logo. |
| `--brand-700` | `#175A57` | Pressed / active. |
| `--brand-tint` | `rgba(31,111,107,0.12)` | Selection glow, hover wash, focus halo. |

The *only* saturated cool color in the world. Reserve it for **brand + the player's own focus/action** — selection, primary CTA, "you are here." Never use it for status.

### 3.4 Status colors (semantic — GDD-mandated, never decorative)

| State | Token | Hex | Reinforcement (required) |
|---|---|---|---|
| Surplus / positive | `--ok` | `#4E9A5B` | Warmer & more saturated than terrain forest. |
| Caution / capping | `--warn` | `#E8942E` | **Hotter, more saturated orange-amber than any world color** + a **secondary non-color cue** (slow pulse or rim) — because amber risks blending into warm clay. |
| Deficit / blocked | `--bad` | `#C64A38` | Warm brick-red; distinct from terracotta terrain by saturation. |

**Law:** status hue never appears except to mean status. Amber especially **never** stands on hue alone — always paired with motion or a rim.

### 3.5 State-on-tile language (how the board shows information)

Structures stay clean; **the tile carries state** (solves Risk 4):

- **Selected/focused:** `--brand-600` ring + `--brand-tint` glow.
- **Active bonus (e.g. +Forest adjacency):** soft `--ok` edge-glow on the tile.
- **Idle / unstaffed:** structure and tile desaturate + drop opacity ~15%.
- **Capping:** `--warn` rim + slow pulse.
- **Blocked / starved:** `--bad` rim.
- **Placement ghost:** semi-transparent structure + live bonus label (`✦ +10%`) reading the target cell before commit.

---

## 4. Shape, Depth & Texture Language

- **Corners:** soft, generous. Cards/panels `--radius-lg: 12px`; tiles/buttons `--radius-md: 8px`; chips `--radius-sm: 6px`. Never sharp corners (they read cold/techy).
- **Shadow (the only one):** `--shadow-soft: 0 2px 6px rgba(58,50,42,0.12)` for tiles/buildings; `--shadow-lift: 0 6px 20px rgba(58,50,42,0.14)` for UI sheets. Warm-tinted, low-opacity, soft — **never** grey/black hard shadows.
- **Texture:** matte, paper-like. A *very* subtle paper grain is allowed on large world fills (barely perceptible); UI stays cleaner. No gloss, no gradients-as-decoration. Gradients only for the faintest material shading.
- **Line weight:** if strokes appear (grid seams, dividers), keep them **hairline and low-contrast** at rest.

---

## 5. Buildings, Resources & Props

### 5.1 Buildings (top-down)

- Each building = **a footprint tile** with a **distinct top-down roof design**: identity from **silhouette + roof motif + color + one centered glyph**.
- Reduced to **clean flat geometry**, one soft shadow, matte fill. Small palette per building (1 base + 1 accent).
- Must be identifiable at both **whole-city zoom** (silhouette + color do the work) and **single-lot zoom** (glyph confirms).
- **State lives in the tile** (§3.5), never in fussy detail on the structure.

**MVP set (5):** Lumber Camp (timber, forest glyph — reads adjacency to forest), Quarry (stone, cut-rock glyph — terrain-locked), Farm (field rows, grain glyph — the sink), House (simple pitched roof, warm — population), Market (open stall / awning, radius glyph — coverage).

### 5.2 Resources (3 in MVP)

Bespoke **filled** mini-glyphs, warm, rounded, one consistent grid:
- **Wood** 🪵 — warm timber tone.
- **Stone** 🪨 — cool warm-grey.
- **Food** 🌾 — muted gold/sage (distinct from status green).

Each: signature filled silhouette + at most one interior accent. Legible at 16px on paper and on tiles.

### 5.3 Props & ambient world

Sparse and functional: forest = clustered simplified tree-crowns from directly above (may spill cell edges); rock = angular stone clusters; water = a soft desaturated band. Props are **quiet** — the board is mostly calm paper with meaningful things on it.

---

## 6. Life & Motion (no characters — "life as light and motion")

**No humans are ever drawn on the board.** Aliveness comes from:

- **Resource flows:** crisp, confident motes traveling along implied routes between buildings (e.g. Lumber Camp → storage). Quick and clean, not floaty.
- **Production pulses:** a sharp, satisfying pulse on a building each time it completes a production cycle (on tick).
- **System density as progress:** more flows, faster rhythm, more glowing tiles = the machine visibly getting busier and more beautiful.
- **Population** appears only in the **UI** (counters, workforce panel), never as sprites.

### Motion character — **Crisp & Precise**

- Quick, confident, tightly-eased. Placement **snaps**; numbers **count up** fast and land; panels **cut** in.
- Easing: default `cubic-bezier(0.2, 0.8, 0.2, 1)` (confident ease-out). Durations short: micro-interactions ~120–180ms, panel transitions ~200–260ms.
- **Minimal bounce/overshoot** — this is an instrument, not jelly. A *tiny* settle is fine; wobble is not.
- **Guard against static:** "crisp" ≠ "absent." Ambient flows and pulses must always keep the world quietly humming. Motion chases sim truth and must be **interruptible/skippable** (offline catch-up may snap many values at once — the displayed value must land correctly, per TDD).

---

## 7. UI / HUD System

**"The map is the UI."** One persistent frame, swappable canvases (Build · Manage · City), per GDD §16.

### Structure
- **Persistent top HUD bar:** curated key resources with net-rate arrows, citizen summary, era, and (later) threat warning. Warm near-white paper sheet, lifted by `--shadow-lift`.
- **Window switcher / drawers:** same paper tier; slide-in with crisp motion.
- **Detail & selection panels:** opaque `--paper-100` sheets, soft-lifted, never translucent over terrain.

### The "lifted sheet" rule (core legibility mechanic)
UI is the **same warm-paper family as the world, one cleaner/lighter/elevated tier.** Always opaque, always shadow-lifted. Status colors appear **only** in the UI tier and on tile rims, where calm paper makes them pop.

### Interaction grammar (consistent everywhere)
**Select → inspect (detail panel) → act.** Learn once, works in all three windows (Pillar 7).

### Progressive disclosure (the minimalism strategy)
Clean default; depth on hover/select/overlay. The **Manage window is the highest minimalism risk** — keep it *rates and problems* by default, breakdowns one tap away. Overlays (Adjacency / Logistics / Happiness) are how spatial info gets rich *without* permanent clutter.

---

## 8. Typography

All-open-source, self-hostable (offline, web-first, non-monetized).

| Role | Typeface | Rules |
|---|---|---|
| **Data & UI** | **Inter** (alt: **IBM Plex Sans** for more warmth) | Everything: numbers, labels, controls, dense data. **Tabular lining figures enforced everywhere** (`font-variant-numeric: tabular-nums`) so digits never jitter as they tick. This is a legibility requirement, not a preference. |
| **Personality** | **Fraunces** (soft optical serif) | *Only* era titles, section headers, "Welcome back," celebratory moments. Reintroduces warmth-through-craft. **A spice, never the body.** |

**Type scale (starting):** display/era `Fraunces` 28–40px · H1 20px · H2 16px · body 14px · caption/label 12px · numeric readouts 14–16px tabular. Warm ink (`--ink-900`) on paper, never pure black on pure white.

---

## 9. Iconography

- **System icons (UI / actions / status):** **filled (solid), soft-cornered**, one consistent grid. Base library: **Phosphor Icons ("Fill" weight)** — free, huge, consistent, with a duotone weight held in reserve for escalation.
- **Resource & building icons:** **bespoke filled SVGs** (few in number, brand-defining, must sit legibly *on tiles*). Signature silhouette + at most one interior accent (light duotone) for disambiguation.
- **Never** thin strokes, **never** sharp corners — icons survive tiny sizes and warm-textured terrain only if filled and generous. Align geometry with Fraunces's softness and the soft shadow language.

---

## 10. Effects & Feedback

- **Placement:** crisp snap to grid + soft `--shadow-soft` settle + a satisfying warm-material sound. Live adjacency preview *before* commit (must-have).
- **Number changes:** fast tabular count-up that lands; net-delta previews before purchase.
- **Positive beats** (bonus active, unlock, welcome-back): brief `--ok` or `--brand` glow pulse — restrained, never confetti-spam.
- **Particles:** sparse and clean — resource motes, a soft production pulse. No dust storms, no sparkle overload. Effects reinforce *legibility* (you can see cause→effect), never obscure the board.
- **Threat telegraphing** (post-MVP): lives in **UI and overlays**, not global lighting (lighting is fixed). Always forewarned, calm, never a jump-scare.

---

## 11. Audio Direction

- **Music:** **ambient / generative calm** — soft evolving pads and organic textures as *atmosphere*, not loopable songs. Never fatiguing over long/idle sessions. (Monument Valley / Alto / Prune.) Warm through timbre, not melody.
- **Interaction SFX:** **warm organic materials** — soft wooden clicks, gentle stone taps, paper slides, muted natural thunks. Sounds "made of" the paper/clay/wood world. Tactile, calm, satisfying.
- **No** musical/harmonic gimmick, no voices, no bustling crowd beds. Everything soft, matte, and premium — the sonic equivalent of warm paper.
- **Respect the idle promise:** audio must be pleasant in 30-second and 3-hour sessions alike; nothing grating on repeat.

---

## 12. Visual Progression — How the World Evolves Across Eras

**Fix the grammar, evolve the palette.** The *rendering language* (flat top-down tiles, the one shadow, icon system, warm-paper UI, crisp motion) **never changes** — protecting one strong identity across a 40-hour arc and keeping the asset pipeline sane. Each **era** gets a **signature palette + material vocabulary + a few new building silhouettes**, so crossing into a new age *feels* like an age dawning.

| Era | Palette / material drift |
|---|---|
| **Primitive / Village** | Warmest, earthiest — tans, thatch, timber, dirt paths. |
| **Town** | Richer warm — brick, tile roofs, cobble; more saturated. |
| **Industrial** | Cooler greys creep in — stone and iron, denser. |
| **Modern** | Cleaner cool neutrals — glass, concrete, crisp. |
| **Advanced** | Most refined — calm high-tech, a restrained cool accent. |

**The arc:** warm→cool and sparse→dense as civilization advances. Buildings change **material**, never **rendering language.**

**Within an era, progress reads as:** the board *filling*, more tiles *glowing* with active bonuses, resource *flows multiplying and quickening*, rising ambient-motion density — the machine visibly getting busier and more beautiful. **Era transition = a designed beat:** the new palette animates in, a Fraunces era title, a short welcome to the new age.

---

## 13. Production & Asset Scope

- **Pipeline:** CSS custom properties (palette, radii, shadows, motion tokens) + SVG primitives + a *small* library of bespoke SVG icons (resources, buildings). Procedural/code for tiles, grid, flows, effects.
- **Bespoke art budget (MVP):** ~3 resource icons + ~5 building tiles + a small system-icon set (mostly Phosphor). Everything else is code.
- **Consistency enforcement:** one tokens file is the single source of truth; components consume tokens, never literals. This *is* the visual style guide in executable form.
- **Performance discipline (from TDD):** structural sharing + granular selectors so only changed values re-render; render cadence decoupled from the 1/sec sim. Stress-test a large city before claiming a milestone done.

---

## 14. Do / Don't Cheat-Sheet

**DO:** warm paper + muted clay · true top-down · one soft shadow · quiet grid · filled icons · tabular numbers · deep-teal for action/selection · status colors only for status · crisp confident motion · life via flows & pulses · opaque lifted UI sheets · warmth via material & Fraunces accents.

**DON'T:** isometric/3D · cute characters or mascots · gloss/neon/gradients-as-decoration · thin stroke icons · pure black text · translucent panels over terrain · decorative green/amber/red · floaty/bouncy jelly motion · hummable folk tunes · anything that reads twee, rustic, or spreadsheet-busy.

---

## 15. Remaining Open Questions (decide before or during production)

1. **Signature paper grain** — exact texture intensity on world fills (barely-there vs none). Prototype both.
2. **Flow-mote visibility** — do resource motes show always, or only on hover/selection? (Legibility vs. calm.) Test in M2–M3.
3. **Overlay heatmap aesthetic** — palette for Adjacency/Logistics/Happiness overlays; must coexist with the reserved status colors without confusion.
4. **Empty-state / first-run look** — the very first frame (blank land + one node) must sell "clean instrument" instantly; needs its own polish pass (M5).
5. **Logo / wordmark** — apply Fraunces + deep-teal; not yet designed.
6. **Advanced-era cool accent** — pick the exact restrained high-tech hue (must not collide with brand teal or status).
7. **Exact tuning of terrain-green vs status-green separation** — validate in-engine that the two never confuse (tie to MVP adjacency legibility test).
8. **Accessibility** — colorblind-safe status set (green/amber/red + the mandated non-color reinforcements); verify amber's secondary cue is sufficient.

---

## 16. Recommended References (mood & mechanics)

- **Monument Valley** — flat geometric elegance, premium calm, restrained palette.
- **Dorfromantik** — soft grid, muted natural warmth, tile-based calm building.
- **Mini Motorways / Mini Metro** — top-down clarity, information-as-color discipline, premium minimalism.
- **Things 3 / Linear** — warm-yet-crisp premium UI, tabular data legibility, restraint.
- **Alto's Odyssey** — muted atmospheric palettes, warmth without clutter.
- **Tiny Glade** — muted material warmth, "clean but alive."
- **Risograph / editorial poster design** — warm-paper palette, limited-ink discipline, matte texture.

---

*This guide governs presentation. When it conflicts with engineering rules, [CLAUDE.md](../CLAUDE.md) wins for architecture; this guide wins for look, motion, and sound. Record any new binding visual decision here with a short rationale, the way D/P/R decisions are recorded in the design docs.*
