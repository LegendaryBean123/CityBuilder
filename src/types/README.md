# `types/`

**Shared contracts** — the TypeScript interfaces and type aliases used across layers (state shapes, event payloads, content definition shapes, intent unions).

Pure type declarations only; no runtime code. Keeping shared contracts here keeps the dependency graph acyclic — layers depend on types, not on each other's internals.

See [CLAUDE.md](../../CLAUDE.md) "Architecture guidelines".
