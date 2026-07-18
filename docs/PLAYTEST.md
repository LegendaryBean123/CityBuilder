# Playtest Guide — v0.1 (MVP / Checkpoint A)

> The point of this playtest is **not** "do people say they like it." It is to answer one
> question with **behavior**: _does the fusion of spatial placement + idle economy land as
> **one** game, and do players **voluntarily rearrange** their city and **come back** for a
> second session?_ Everything below is built to observe that, not to solicit opinions.

This is the validated-MVP build (M0–M6). It is a single screen: gather → buy → place → staff
→ produce → reinvest, with two adjacency rules (terrain + market), land expansion, data-driven
unlocks, offline catch-up, and a first-run teacher.

---

## 1. The build

- **Shareable build:** `npm run build` → `dist/` (static, host anywhere; also `npm run preview`).
- **Playtest instrumentation:** open the build with **`?playtest=1`** appended to the URL. This
  shows a subtle **Session** footer counting behaviors (rearranges, placements, purchases,
  removals, expansions, minutes). The default URL hides it so the MVP stays clean.
- **No backend, no accounts, local save only.** A tester's progress lives in their browser
  (IndexedDB); closing and reopening is a real returning-player test (offline catch-up runs).

## 2. What to ask a tester to do

Give them the URL and **almost nothing else** — the first-run coach-marks teach the loop. The
only framing: _"Play until it feels like a natural stopping point. I'll watch; I won't help."_

Do **not** explain buy-vs-place, staffing, or adjacency. Whether they discover those **is the
test**. Resist the urge to rescue them; note where they get stuck instead.

## 3. What to observe (behavior, not opinion)

Watch and log these. The `?playtest` footer captures the counts; you capture the context.

| Signal | Where | Ties to |
| --- | --- | --- |
| **Rearrangements** (moved an already-placed building) | footer `rearranges` | **Success criterion 2** (voluntary rearranging) — the headline metric |
| Did they **staff** without being told twice? | watch | Criterion 3 (placement + labour feel like one game) |
| Did they use **adjacency** on purpose (place next to forest / centre a Market)? | watch + building breakdown | Criterion 3; **A7** (adjacency "matters but isn't solved") |
| Did they open a **breakdown** (tap a resource/building) to understand a number? | watch | Legibility landed |
| **Session length** to a natural stop | footer `min` | **A2** (calm isn't boring) |
| Did they **return** for a 2nd session, and how did they react to "Welcome back"? | next day | **A8** (offline delights vs. confuses) |
| Where did they **stall / misread / quit**? | watch | Onboarding + legibility gaps |

**One question at the end is allowed** (opinion, secondary): _"Would you open this again
tomorrow?"_ — but weight the **behavior** (did they actually return?) over the answer.

## 4. Success criteria (from MVP.md / ROADMAP.md)

M6 / Checkpoint A is a **go/no-go** on the core thesis. The MVP succeeds if:

1. Players reach the full loop (gather→buy→place→**staff**→produce→reinvest) unaided.
2. **Players voluntarily rearrange their city** (not because we told them to). ← the big one
3. The spatial layer and the idle layer feel like **one** game, not two bolted together.
4. There is a **"just one more"** pull — they choose to keep going / come back.

Friends-and-family testers are fine for this loop-sanity gate, but **discount politeness**:
"I liked it" with zero rearranges and a 3-minute session is a **fail signal**, not a pass.

## 5. Collecting results

For each tester, record: rearranges / placements / session minutes (from the footer), a
one-line "where they stalled," and whether they returned. A row per tester is enough — the
pattern across ~5 testers is what informs the GO / ITERATE / PIVOT call, not any single run.

## 6. Known rough edges (don't file these as bugs)

- A very short reopen (a few seconds) still shows a "Welcome back … nothing changed" line.
- The board is a fixed square that grows with expansion; no zoom/pan yet.
- Balance is first-pass (tuning happens at M17); watch for a dominant layout (Risk 3) and
  note it, but don't treat it as broken.
