# `engine/`

**Generic simulation substrate — no game rules.** The load-bearing seams every system plugs into: clock/tick, event bus, modifier stack, spatial service, seeded RNG, content registry, and `simulate()`.

**Rules (enforced by lint):**

- Never imports React, the DOM, or anything in `ui/`/`app/`. Dependencies point downward only.
- No `Date.now()` / `new Date()` (time is passed into the tick — D1) and no `Math.random()` (use the seeded RNG — D2).

See [CLAUDE.md](../../CLAUDE.md) and [docs/TDD.md](../../docs/TDD.md). *No implementation yet — added in M1.*
