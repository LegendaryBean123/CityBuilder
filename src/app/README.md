# `app/`

**Window roots** that wire the game together: selectors → components, and callbacks → intents. This is where the reactive view meets the sim.

Unlike `ui/` (dumb, reusable presentational components), `app/` holds the composed screens (Build / Manage / City) and the wiring that dispatches intents.

See [CLAUDE.md](../../CLAUDE.md) "Architecture guidelines".
