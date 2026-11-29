# Delivery: the two sides together, the E2E tests, the live tests, a review, a fresh clone notes
## State
Phase 1 not started. The plan was written on 2026-11-29, before tasks 1 to 3 ran: the repository held only the
harness and ARCHITECTURE.md.
## Next
1. `git status --short && git log --oneline -15`: tasks 1 to 3 are committed and their `notes.md` say done. If
   not, stop and tell Kfir.
2. `npm run check` green before anything is touched.
3. Read the files that phase 1 names and write the names below, under "Names read from the code".
4. Check the three points this task needs from the Playwright configuration of task 1 (Decisions). One that does
   not hold: tell Kfir at once.
## Blockers
(none)
## Last reviewed
(none)
## Names read from the code
(phase 1 fills this: the function that builds the application, the LLM interface, `webServer`, the scripts)
## Findings
(what does not meet, from the walk, the live runs, the review and the clone; each with its fix commit or "to Kfir")
## Changes to a prompt or to the criteria
(the line, the scenario it fixed, the commit; sections 7 and 9 of ARCHITECTURE.md may then need Kfir's hand)
## Done when
(phase 5 fills this: the five lines of section 1, each with the command and the result that showed it)
## Log
- 2026-11-29 created plan. Kfir decided: the solution in words fails a live scenario; the review covers the whole
  product since 368840d; live green is three runs in a row with no retry; the fresh clone behaves as a new machine.
- 2026-11-29 Kfir added what this task needs from task 1: the Playwright configuration starts
  `tests/e2e/server.ts` (written here, with a fake LLM) and not `npm start`, does not reuse a running server, and
  `npm run e2e` builds the client first. The root files freeze when task 1 ends.
