# `persistence/`

**Save/load, versioning, migrations, backups, and the storage adapter** (IndexedDB for the web target — P3).

- **Versioned saves from day one** (cheap; the reserved-slot approach keeps future features from forcing a break).
- State is **plain serializable data** — no class instances, no functions, no bare `Map`/`Set` in saved state.
- Offline catch-up is *replay N ticks on load*, not a separate math model (enabled by the deterministic sim — D1).

See [CLAUDE.md](../../CLAUDE.md) and [docs/TDD.md](../../docs/TDD.md). *No implementation yet — save skeleton lands in M1.*
