# `content/`

**TypeScript typed-data definitions (D6)** — buildings, resources, recipes, tech, terrain, events. Pure data in a JSON-serializable shape; **no logic.**

Content is referenced by **string ID, never by hardcoded branch** — logic reads what a definition *says*. New content is added here as data; a validation test checks that every string-ID reference resolves.

See [CLAUDE.md](../../CLAUDE.md) and [docs/TDD.md](../../docs/TDD.md). *No definitions yet — content arrives with the systems that consume it.*
