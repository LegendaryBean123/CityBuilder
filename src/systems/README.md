# `systems/`

**The game itself:** economy, production, placement, inventory, citizens, tech, progression, resilience, stats, achievements. **One folder per system, narrow public surface.**

Systems coordinate via the **event bus** and shared services — they never import each other's internals. Computation flows down through the modifier stack; coordination flows sideways through the event bus.

**Rules (enforced by lint):** same as `engine/` — headless and deterministic. No React/DOM, no wall-clock time, no unseeded randomness.

See [CLAUDE.md](../../CLAUDE.md) and [docs/TDD.md](../../docs/TDD.md). *No implementation yet — systems land from M1 onward.*
