# la-client: the Angular client notes
## State
Phase 1 not started. The plan was written on 2026-11-29 before task 1 (contract) landed: `shared/api.ts`,
`package.json` and `client/` were not in the folder, so the plan follows ARCHITECTURE.md section 6.
## Next
1. Run the gate of Phase 1: `shared/api.ts`, the `build` script in `package.json` and the shell on Angular 21 in
   `client/` exist, `shared/api.ts` agrees with section 6 as copied at the end of `plan.md`, and `.gitignore`
   lists `.playwright-mcp/`, `test-results/` and `playwright-report/`. Something missing or different: stop and
   ask Kfir.
2. Angular CLI MCP server: `list_projects`, `get_best_practices` with the workspace path, then the
   `search_documentation` queries that Phase 1 names. Write the version and what differs from
   `.claude/rules/angular.md` into the Log.
3. `client/src/index.html` (`lang`, `dir`, the title), `app.config.ts`, then `ApiService`.
## Blockers
Task 1 (contract) has not landed in this folder. Phase 1 starts after it.
## Last reviewed
(none)
## Log
- 2026-11-29 created plan. Kfir decided in the interview: write the plan now from section 6 with a gate; the
  Hebrew texts that section 12 does not name; `בדיקה` disabled on an empty answer and `maxlength` 1000; Enter is
  a new line; math inside Hebrew text is shown left to right by the client. All of them are in the Decisions of
  `plan.md`.
- 2026-11-29 the bidi check behind the last decision: `research/bidi-check.html`, run with
  `chrome-headless-shell --headless --dump-dom`. Left edges in a `dir="rtl"` page: `חשבו: 92 - 57` has 92 at 738
  and 57 at 709 (read left to right: 57, 92); `חשבו: 47 + 38` has 47 at 738 and 38 at 705; `כמה זה 90 - 50?`
  has 90 at 734 and 50 at 704; `3x + 4 = 19` keeps its order (3x at 610, 19 at 668); with
  `<span dir="ltr">92 - 57</span>` 92 is at 709 and 57 at 738.
- 2026-11-29 the generic guide of the Angular CLI MCP server was read (no workspace existed yet, so
  `list_projects` was empty): standalone and no `standalone: true`, signals with `set` and `update`,
  `computed()`, `OnPush`, `input()` and `output()`, `inject()`, built-in control flow, `class` and `style`
  bindings, `providedIn: 'root'`, host bindings in the `host` object, AXE and WCAG AA. It also prefers lazy
  routes, reactive forms and the async pipe: the plan does not use them, and says why in Decisions. Phase 1
  repeats the call with the workspace path.
- 2026-11-29 the Playwright MCP server had no browser (it wanted Chromium build 1255, the cache held up to 1254).
  With Kfir's word: `npx @playwright/mcp install-browser chrome-for-testing`, into `~/.cache/ms-playwright`.
  Checked after: the MCP server opens a page. It also writes snapshots into `.playwright-mcp/` at the root of
  the repository, which `.gitignore` does not list; the one file of the check was removed. For Kfir: a line for
  `.playwright-mcp/` in `.gitignore` (a root file, not of this task).
- 2026-11-29 Kfir: `.gitignore` also lists `.playwright-mcp/`, `test-results/` and `playwright-report/`, and
  task 1 writes those lines. This task only checks them at the gate of Phase 1 and touches no root file. (The
  plan first held it as a step of this task with an exception to the ownership; Kfir corrected that the same
  day.)
- 2026-11-29 ARCHITECTURE.md changed in the working tree after the plan was written: the validator table of
  section 7, the first line of section 12 (`Angular 21 (LTS)` in place of `Angular, latest stable`) and the
  dependencies of section 16 (`concurrently`, Prettier). On Kfir's word sections 6 and 12 were copied into
  `plan.md` again, and the copy matches; section 6 itself did not change. The gate of Phase 1 and the risk about
  the version now name Angular 21. The flow for the tester still holds under the new table of section 7 (`40`
  is `incorrect`, `30 + 5` is `partial`, `35` is `correct`).
- 2026-11-29 the latest `@angular/core` on npm is 22.3.0. Node on this machine is v22.16.0. The git identity and
  `core.hooksPath` are set as CLAUDE.md asks.
