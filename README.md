# Idle City Builder

A single-player, offline **cozy optimization city-builder** — an idle economy welded to a spatial board where *placement changes your numbers*. Built as a headless, deterministic simulation with React as a reactive view over it.

This repository currently contains the **project foundation** (toolchain + minimal scaffold). Game systems are built on top per the roadmap.

## Tech stack

React · TypeScript · Vite · Tailwind CSS (PostCSS + Autoprefixer) · Zustand · Motion · Vitest · ESLint · Prettier
*(Tauri desktop is introduced later in the roadmap — M18; web-first for now.)*

## Getting started

```bash
npm install        # install dependencies
npm run dev        # start the dev server (http://localhost:5173)
```

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Typecheck (`tsc`) and build for production |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Typecheck without emitting (`tsc --noEmit`) |
| `npm run lint` | Lint with ESLint (incl. architecture boundary rules) |
| `npm run format` | Format with Prettier |
| `npm run deploy` | Deploy to GitHub Pages (triggers the Deploy workflow) |

## Project structure

```
.
├── CLAUDE.md            # development guide & binding engineering rules (read first)
├── README.md           # this file
├── index.html          # Vite entry HTML
├── docs/               # project planning documents
│   ├── GDD.md          #   Game Design Document
│   ├── TDD.md          #   Technical Design Document (architecture)
│   ├── MVP.md          #   Minimum Viable Product scope
│   ├── ROADMAP.md      #   Development roadmap
│   └── archive/        #   superseded drafts
├── .github/workflows/  # CI (guardrails) + Deploy (GitHub Pages)
├── src/                # layered architecture (see docs/TDD.md); each folder has a README
│   ├── engine/         #   generic deterministic sim substrate (no game rules)
│   ├── systems/        #   the game: economy, production, placement, citizens, …
│   ├── state/          #   Zustand stores, selectors, intents (the React↔sim bridge)
│   ├── content/        #   typed-data definitions (buildings, resources, …)
│   ├── persistence/    #   save/load, versioning, migrations, storage adapter
│   ├── ui/             #   dumb presentational components
│   ├── app/            #   window roots wiring selectors → components → intents
│   ├── types/          #   shared contracts (interfaces, type aliases)
│   ├── utils/          #   pure helpers
│   ├── components/     #   legacy scaffold example (folds into ui/ during M1)
│   ├── styles/         #   global styles (Tailwind entry)
│   ├── App.tsx         #   root component
│   └── main.tsx        #   app entry
└── <config>            # vite, tsconfig, tailwind, postcss, eslint, prettier
```

> The layered folders above are the architecture's **seams** (TDD §88): the boundary
> lint rules in [eslint.config.js](eslint.config.js) enforce that `engine/`/`systems/`
> stay headless and deterministic, and that store writes go through `state/`. Folders
> currently hold a `README.md` documenting their purpose; implementation lands from M1.

## Deployment

The production web bundle is published to **GitHub Pages** by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

**One-time setup (per repository):**

1. Push this repo to GitHub.
2. Settings → **Pages** → **Source: GitHub Actions**.

**Deploying:**

- **Automatic** — every push to `main` builds and publishes.
- **Manual (one command)** — `npm run deploy`, which runs `gh workflow run deploy.yml`
  (requires the [GitHub CLI](https://cli.github.com/) authenticated: `gh auth login`).
  Or trigger it from the repo's **Actions** tab via "Run workflow".

The Vite `base` is set to `'./'` so the bundle works from a Pages project subpath
(`https://<user>.github.io/<repo>/`) without hardcoding the repository name.

## Architecture guardrails

Two mechanisms keep the codebase honest under solo-dev pressure; both run in CI:

- **Boundary lint rules** ([eslint.config.js](eslint.config.js)) — `engine/` and
  `systems/` may not import React/react-dom, use `Date.now()`/`new Date()`, or call
  `Math.random()`; and `.setState()` (direct store mutation) is forbidden outside
  `state/`. These encode CLAUDE.md's "hard rules".
- **CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) — runs typecheck,
  lint, tests, and build on every push and pull request; any failure fails the build.

## Documentation

Start with [CLAUDE.md](CLAUDE.md) for the engineering rules, then the [docs/](docs/) folder for full design and architecture context.
