import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import prettier from 'eslint-config-prettier'

// Shared messages so a lint failure explains the architectural rule it enforces
// (see CLAUDE.md "The hard rules" and TDD.md decisions D1/D2/D7).
const NO_REACT_IN_SIM =
  'engine/ and systems/ are the headless deterministic sim: they must never import React, react-dom, or the DOM. Dependencies point downward only (UI → state → systems → engine).'
const NO_WALLCLOCK =
  'The sim must be deterministic (D1): no Date.now()/new Date(). Time is passed into the tick.'
const NO_UNSEEDED_RANDOM =
  'The sim must be deterministic (D2): no Math.random(). Use the seeded RNG from engine/.'
const NO_DIRECT_STORE_MUTATION =
  'Never mutate a store directly with .setState() outside state/. All writes go through intents (CLAUDE.md: "The UI never mutates gameStore directly").'

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },

  // ── Architecture boundary: the headless sim (engine/ + systems/) ─────────────
  // No React/DOM here, and no wall-clock time or unseeded randomness.
  {
    files: ['src/engine/**/*.{ts,tsx}', 'src/systems/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: NO_REACT_IN_SIM },
            { name: 'react-dom', message: NO_REACT_IN_SIM },
          ],
          patterns: [
            { group: ['react', 'react/*', 'react-dom', 'react-dom/*'], message: NO_REACT_IN_SIM },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: NO_WALLCLOCK,
        },
        {
          selector: "NewExpression[callee.name='Date']",
          message: NO_WALLCLOCK,
        },
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: NO_UNSEEDED_RANDOM,
        },
      ],
    },
  },

  // ── Architecture boundary: store writes go through intents ───────────────────
  // Direct `store.setState(...)` is only allowed inside state/ (where intents live).
  // Uses no-restricted-properties (the lightest rule) so it composes with the
  // sim's no-restricted-syntax block above without overriding it.
  //
  // KNOWN LIMITATION (reviewed M0, kept intentionally): this matches ANY member
  // named `setState` by name — it has no idea whether the object is actually a
  // Zustand store. Two theoretical false positives:
  //   1. React class components' `this.setState` — we use only function components,
  //      so this never occurs.
  //   2. Any third-party object that happens to expose a `.setState` method.
  // Neither exists in the codebase today, so refining it now would be speculative
  // (violates CLAUDE.md "no speculative abstraction"). If a real false positive
  // appears, tighten to the store pattern (e.g. a no-restricted-syntax selector on
  // `use*Store.setState`) or add a scoped eslint-disable with a reason at that line.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/state/**'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: 'setState', message: NO_DIRECT_STORE_MUTATION },
      ],
    },
  },

  // Keep ESLint and Prettier from fighting — must come last.
  prettier,
)
