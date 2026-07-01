# `state/`

**The only bridge between React and the sim:** Zustand stores, selectors, and intents.

- **Two stores by lifetime:** `gameStore` (sim-backed, canonical, **saved**) and `uiStore` (ephemeral view state — **never saved**).
- **Intents are the write API** — validated, applied by systems, deterministic. `store.setState(...)` is permitted **only here**; everywhere else the boundary lint forbids it.
- **Derive, don't store:** net rates, affordability, breakdowns, etc. are memoized selectors, not stored fields.

See [CLAUDE.md](../../CLAUDE.md) "State management rules".
