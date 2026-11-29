# The skeleton and the contract notes

## State

Phase 1 done on the branch `feat/contract`: one install, the eight scripts and the contract. Phase 2 not started.

## Next

1. Phase 2, first step: read `.claude/rules/server.md`, then check Express 5 and dotenv 18 with context7.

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
- 2026-11-29 deviation, phase 1 steps 1 and 2: the tree was clean at the start. Kfir's commit `f4fb625` already
  carries the whole of `ARCHITECTURE.md` (the two phrases, sections 7 and 8, and in section 16 the four
  branches and the two worktrees), so there was no diff to read and no hunk to ask about. The last bullet of
  Kfir's answers in the Decisions ("uncommitted; phase 1 commits them") is history. The commit of phase 1
  leaves `ARCHITECTURE.md` out of its paths: it has no change.
- 2026-11-29 Kfir: the plan runs to its gate on the branch `feat/contract`, one commit per phase; at the gate
  the branch is pushed and a pull request to `main` is opened, not merged.
- 2026-11-29 phase 1: `npm install` on Node 22.16.0 and npm 10.9.2 added 476 packages with no `ERESOLVE`; the
  resolved versions are the ones of the plan. It reports 18 vulnerabilities (17 moderate, 1 critical): not
  touched, the dependency list is Kfir's. `npx playwright install chromium` asked for nothing; the builds
  `chromium-1255` and `chromium_headless_shell-1255` are in the cache. `shared/api.ts` read against section
  6: five fields, two actions, four statuses and null, six error codes. Sections 5, 6 and 13 of the plan are
  identical to `ARCHITECTURE.md`.
