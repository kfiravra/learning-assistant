# la-client: the Angular client notes
## State
Phases 1 and 2 are done and the build is green: the list screen, and the exercise screen with the feed, the
textarea, `בדיקה`, `רמז` and `התחלה מחדש`. Phase 3 is next. No route of the server exists on this branch yet, so
nothing was clicked through.
## Next
1. Phase 3: the pending state, the failure line, the solved state.
2. The layout at 390 wide and the look at both widths.
3. Do the routes exist in `server/app.ts`? On this branch they do not: the look moves to task 4.
## Blockers
None.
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
- 2026-11-29 the gate of Phase 1 passed, on the branch `feat/client` at `ec048d8` (task 1 merged as pull request
  1). `shared/api.ts` agrees with section 6 as copied in `plan.md`; `package.json` has `build`
  (`cd client && ng build`); `.gitignore` lists `.playwright-mcp/`, `test-results/` and `playwright-report/`.
  What the shell holds:
  - Angular 21.2.26 (`@angular/core`), the CLI and `@angular/build` 21.2.31. One `node_modules`, at the root.
    `@angular/forms` is installed.
  - The type names of the contract: `PublicExercise`, `StudentAction`, `AnswerStatus`, `AssistantResponse`,
    `HealthResponse`, `ErrorCode`, `ErrorResponse`.
  - `shared/` is imported by a relative path with `import type` (`../../../shared/api` from `client/src/app/`);
    there is no alias.
  - File names have no `.component` suffix: `app.ts`, `app.html`, `app.css`, `api.service.ts`; the class of
    the shell is `App`. So the screens are `list-screen.ts` with the class `ListScreen`, and so on.
  - `client/angular.json` and `client/proxy.conf.json` sit in `client/`; the proxy sends `/api/**` to 3000.
- 2026-11-29 the Angular CLI MCP server with the workspace: `list_projects` gives `frameworkVersion` 21;
  `get_best_practices` with the workspace path gives the same guide as without it. `search_documentation` with
  version 21 for `provideHttpClient`, `withComponentInputBinding`, `HttpErrorResponse` and zoneless change
  detection: `searchedVersion` is 21 in all four. Zoneless is the default in v21 and the shell does not call
  `provideZoneChangeDetection`; an input with no matching route value is `undefined`; `HttpErrorResponse.error`
  is typed `any` and holds the body of the failed response. No API is gone and nothing differs from
  `.claude/rules/angular.md` beyond the three preferences that Decisions already name.
- 2026-11-29 where the shell of task 1 and the plan differ, all inside `client/`, settled the way the plan says:
  the method `health()` of `ApiService` became `getHealth()`; `index.html` already had `lang`, `dir` and the
  title, so that step changed nothing; the shell already asked for the health and showed three lines
  (`העוזר זמין.`, the line for a missing key, `אין חיבור לשרת.`), and only the line for a missing key stays.
- 2026-11-29 Phase 1 done, `npm run build` green. The links of the list lead to `/exercise/:id`, a route that
  Phase 2 adds. The line for a missing key came with the shell of task 1 and stayed in the shell; Phase 3 gives
  it its place in the look. CSS class names are kebab-case (`exercise-link`), the convention of CSS; the colours
  are custom properties in `styles.css`, each text pair checked at 4.5 to 1 or more.
- 2026-11-29 the Angular CLI MCP server for Phase 2, `searchedVersion` 21 in every result. A query of several
  words came back empty three times; one term per query works (`two-way binding`, `afterRenderEffect`,
  `viewChild`, `input.required`).
  - The textarea: the guide binds a form control with `[(ngModel)]` and `FormsModule`. `@angular/forms` is
    installed, so the screen uses it with the `answer` signal; no native `value` and `input` bindings.
  - Scrolling: `afterRenderEffect` is stable in v21 and the guide asks for an explicit phase; the screen uses
    `read`.
  - `@switch` has an exhaustive check, `@default never;`. It compiles on a value that is a union itself (the
    status, with `@case (null)` for a hint). On `entry.kind` the build fails (`Property 'kind' does not exist
    on type 'never'`): after the three cases `entry` is `never`. So the switch on the kind of a feed entry has
    no `@default`; the status switch has the check.
- 2026-11-29 how Phase 2 read the plan where it gave no detail:
  - The title of an exercise goes through `TextWithMath` as well, on both screens: section 7 gives no titles,
    and a title with `92 - 57` in it would be drawn backwards. A title with no math is one run.
  - `splitMathRuns` also holds two edges the table does not have: a run opens with a sign only when no letter
    or digit stands before it (`ב-3 + 4` gives `3 + 4`), and a term never starts inside a Latin word
    (`box = 3` gives nothing). The seven cases of the table and nine of my own passed in a scratch script;
    nothing of it is in the repository. The pattern does not know `*`, `/`, `×`, `÷`, brackets or the minus
    sign of Unicode: a message with `15 / 3 = 5` is split at the wrong place.
  - "Scrolls to its newest entry": after an addition the input area is scrolled into view with
    `block: 'nearest'`. The newest entry sits right above it, so the message and the place to answer are seen
    together; scrolling the entry itself would leave the textarea under the fold on a phone.
  - The feed puts the student's entries at the start of the line and the assistant's at its end; only an
    assistant entry has a frame and a status label.
  - A failed action shows nothing yet: the failure line is Phase 3.
- 2026-11-29 Phase 2 done, `npm run build` green, commit `719db75`. That commit holds the code only: the script
  that ticked the steps stopped on a wrong count of mine (12 steps, not 11) and the commit ran anyway, so the
  ticks and these notes are the commit after it. `prettier --check client/src` flags `client/src/main.ts`, a
  file of task 1 that this task did not touch.
