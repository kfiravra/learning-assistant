# la-client: the Angular client notes
## State
The three phases are done, with one fix commit after the pull request opened, and `npm run build` is green. The client was never run against the real server: its
routes are not on this branch. What was seen in a browser was seen against a stand-in (the Log, 2026-11-29).
## Next
1. Kfir: review and merge the pull request of `feat/client`.
2. Task 4, once `feat/server` is merged too: `npm run dev`, then the flow for the tester at the end of Phase 3
   in `plan.md`, at 1280 and at 390 wide, with and without a key.
3. Task 4, when the real model answers: `splitMathRuns` does not know `:` as a division sign, the minus sign
   of Unicode, or a letter other than `x`. A message that uses one of them is split at the wrong place.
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
- 2026-11-29 how Phase 3 read the plan where it gave no detail:
  - `isSolved` is a `computed()` over the feed, not a signal that a response sets: an assistant entry with the
    status `correct` is what solved means, and `התחלה מחדש` clears it with the feed
    (`.claude/rules/angular.md`: derived, never a stored copy).
  - The error code is read by `errorCodeOf` in `api.service.ts`, so `HttpErrorResponse` stays in the one file
    that knows HTTP. The screen compares the code with a constant typed `ErrorCode`.
  - The failure switch has no `@default never`: `failure()` is a call, and a call is not narrowed from one
    case to the next, so the check fails the build. With no failure the region is empty.
  - The failure line stands between the textarea and the buttons. On a solved exercise the link back to the
    list stands above the label of the textarea.
  - A math run is an inline block: at 390 wide `90 - 50` broke into `90 -` and `50` on two lines; now a run
    moves to the next line whole, and a run longer than the line wraps inside its own box.
- 2026-11-29 the routes: `server/app.ts` on this branch answers `/api/health` only, and `feat/server` (at
  `3ebd20e`, the validator and the sessions) has no route yet. So the look at 1280 and at 390 wide against the
  real server moves to task 4, with the flow for the tester at the end of Phase 3 in `plan.md`. The tester
  agent was not run.
- 2026-11-29 what was looked at instead, so the screens were not sent unseen. A scratch script outside the
  repository served the built client and answered the three routes of the contract with canned replies (ports
  3111 to 3113; 3000 and 4200 were not touched), and drove headless Chromium through the Playwright library at
  1280 by 800 and at 390 by 844. It is my stand-in, written from section 6: it shows the client against the
  contract, not the two sides together. Seen at both widths:
  - The list: the heading, three subjects in the order returned, five links. In `חשבו: 92 - 57`, on the list
    and in the instructions, 92 stands to the left of 57; the text of the instructions has no added space.
  - `בדיקה` is disabled on an empty textarea and on spaces; `maxlength` is 1000.
  - Pending: the three buttons disabled, the textarea read-only, `העוזר חושב…` in the feed and no entry yet.
  - `40` gives `עוד לא` and an empty textarea; `30 + 5` gives `בדרך הנכונה`; a help click gives `ביקשתי רמז`
    and `רמז 1 מתוך 3` and keeps the text of the textarea.
  - A 500 gives `משהו השתבש. נסו שוב.`, keeps the text, adds nothing to the feed. A 503 with
    `assistant_unavailable` gives `העוזר לא זמין כרגע.`; the next click clears the line.
  - `35` gives `נכון`: the textarea and the two buttons disabled, `התחלה מחדש` active, the link back shown.
    `התחלה מחדש` empties the feed, and the next answer goes out in a new session.
  - An unknown id shows `התרגיל לא נמצא.` and the link; any other path lands on `/`; the name in the header
    leads to `/`. Without a key the line for a missing key is on both screens. A failed list shows the failure
    line on both screens.
  - The page never scrolls sideways, with a word of 90 letters and with a sum of 30 terms; line breaks are
    kept; the three buttons are 44px high on one row; the textarea takes the whole column; after each response
    the input area ends at the bottom of the viewport.
  - The request bodies held `action`, `sessionId` and `answer` only. The console showed nothing but the 500
    and the 503 that the stand-in returned on purpose.
  The look found two faults, both fixed in Phase 3: a disabled `בדיקה` under the pointer took its hover colour
  (the hover rules now name `:enabled`), and the split math run above. The screenshots are not in the
  repository.
- 2026-11-29 not done, and known: the exercise screen keeps its feed if the router reuses it for another id; no
  link of the client leads from one exercise to another, and a typed address reloads the page. No focus is
  moved after a response.
- 2026-11-29 Phase 3 done, `npm run build` green.
- 2026-11-29 three fixes asked for after pull request 2 opened, in one commit
  (`fix(client): entry type, math runs with division and brackets`):
  - The field that tells the feed entries apart is `type`, not `kind`: the naming rule, no abstract names. The
    plan and the older lines of this Log still say `kind`.
  - A math run also holds `*`, `/`, `×`, `÷`, `·` and round brackets, and a bracket that opens right after a
    term joins with no operator (`3(x + 4) = 21`). This widens the definition of Phase 2 in `plan.md`. The
    pattern cannot count brackets, so a bracket at an edge of a match with no partner inside it is given back
    to the text: `(ראו 3 + 4)` gives `3 + 4`, and `(3)` is still not a run. The scratch check now holds 50
    cases, the 16 from before and 34 new, and all pass; it is still outside the repository. With the stand-in,
    at both widths, `x = 15 ÷ 3` and `(19 - 4) / 3` in a hint are drawn left to right, and the rest of the
    flow behaves as before the rename. A date such as `29/11/2026` now counts as a run; it is drawn the same
    either way.
  - `client/src/main.ts` is formatted with Prettier; `prettier --check client/src` is clean.
