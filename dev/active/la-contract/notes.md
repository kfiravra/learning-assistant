# The skeleton and the contract notes

## State

Phase 1 not started. `ARCHITECTURE.md` already holds this task's two phrase edits (section 12: `Angular 21 (LTS)`;
section 16: the list gains `concurrently` and Prettier), uncommitted, made in the planning session at Kfir's word.

## Next

1. Phase 1, first step: `git status --short`, `node --version`, see that 3000 and 4200 are free, then
   `git diff ARCHITECTURE.md` (ask Kfir about any hunk that is not the two phrases).

## Blockers

(none)

## Last reviewed

(none)

## Facts for the README (Kfir's text)

- Node 22.12 or newer. Angular is 21 (LTS) because Angular 22 refuses Node below 22.22.3 / 24.15.
- The E2E tests need the browser once: `npx playwright install chromium`. `npm install` does not download it.
- Vitest is held at 4.0: Vitest 5 conflicts with the builder of Angular 21, and 4.1 makes npm 10 crash while
  resolving (it accepts Vite 8).

## Log

- 2026-11-29 created plan. Seven answers from Kfir (Angular 21 LTS, `concurrently`, the browser as a separate
  command, one health test owned by this task, the workspace inside `client/`, Prettier kept with one root
  configuration, the two phrases of `ARCHITECTURE.md`), all in the Decisions of the plan.
- 2026-11-29 two additions from Kfir after the plan was written: the Playwright configuration starts
  `tsx tests/e2e/server.ts` (test code with a fake LLM, task 4 writes it), not `npm start`, never reuses a
  running server, and `npm run e2e` builds the client first; `.gitignore` also lists `.playwright-mcp/`,
  `test-results/` and `playwright-report/`.
- 2026-11-29 a throwaway install in the scratchpad proved the dependency set, the layout and the server
  toolchain on Node 22.16.0 and npm 10.9.2; the results and the resolved versions are in the plan.
- 2026-11-29 edited the two phrases of `ARCHITECTURE.md` during planning, at Kfir's word, so that the
  `la-client` session can copy section 12 again. Seen at the same time: other sessions changed sections 7 and
  8 of the same file; not this task's changes, and phase 1 asks Kfir before its commit carries them.
