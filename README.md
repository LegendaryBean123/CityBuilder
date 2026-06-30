# Idle City Builder

A single-player, offline **cozy optimization city-builder** — an idle economy welded to a spatial board where *placement changes your numbers*. Built as a headless, deterministic simulation with React as a reactive view over it.

This repository currently contains the **project foundation** (toolchain + minimal scaffold). Game systems are built on top per the roadmap.

## Tech stack

React · TypeScript · Vite · Tailwind CSS (PostCSS + Autoprefixer) · Zustand · Vitest · ESLint · Prettier
*(Motion and Tauri are introduced later in the roadmap; web-first for now.)*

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
| `npm run lint` | Lint with ESLint |
| `npm run format` | Format with Prettier |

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
├── src/
│   ├── components/     # presentational UI components
│   ├── state/          # Zustand stores
│   ├── utils/          # pure helpers
│   ├── styles/         # global styles (Tailwind entry)
│   ├── App.tsx         # root component
│   └── main.tsx        # app entry
└── <config>            # vite, tsconfig, tailwind, postcss, eslint, prettier
```

> As the game grows, `src/` expands into the layered architecture described in
> [docs/TDD.md](docs/TDD.md) (`engine/`, `systems/`, `content/`, `persistence/`, …).
> Folders are added when a feature needs them — not up front.

## Documentation

Start with [CLAUDE.md](CLAUDE.md) for the engineering rules, then the [docs/](docs/) folder for full design and architecture context.
