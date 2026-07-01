# `ui/`

**Dumb presentational components** — props in, callbacks out. No game logic lives here; that belongs in `systems/` and in the `app/` window roots.

Components read via granular selectors so only changed values re-render (sim cadence is decoupled from render cadence). Motion animations chase sim truth and are never the source of truth.

See [CLAUDE.md](../../CLAUDE.md) "UI & performance expectations".
