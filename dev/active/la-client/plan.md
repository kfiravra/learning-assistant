# la-client: the Angular client
Created: 2026-11-29 · Task 3 of ARCHITECTURE.md section 16
Owns: `client/**`, and this folder (`dev/active/la-client/`); the task edits and commits nothing else
Verify: `npm run build`

## Goal

A student gets the screens of the tutor: a list of the exercises grouped by subject, and one screen per exercise
with the instructions, a feed of what happened, one textarea and two buttons, `בדיקה` and `רמז`. The client sends
one student action and shows one assistant response; the server decides the status, the help level and the
message. Why now: the server task builds the routes at the same time against the same frozen contract, task 4
needs both sides for the E2E flows, and the submission is due on Monday 2026-11-30 at 09:00.

## Decisions

Decided by Kfir on 2026-11-29, in the interview of this plan:

- The plan was written before task 1 landed: `shared/api.ts`, `package.json` and `client/` were not in the folder,
  so the plan follows section 6 as copied below. Phase 1 opens with a gate that reads the real contract
  (alternative rejected: wait for task 1 before writing the plan).
- The Hebrew texts that section 12 does not name:

  | where | text |
  |---|---|
  | a help request of the student, in the feed | `ביקשתי רמז` |
  | the label of a hint | `רמז 2 מתוך 3` (the help level of the response, out of the highest level) |
  | the link back to the list | `חזרה לרשימת התרגילים` |
  | an exercise id that the list does not have | `התרגיל לא נמצא.` |
  | the label of the textarea | `התשובה שלכם` |
  | the name in the header | `עוזר למידה` |
  | the heading of the list | `תרגילים` |
  | the list is still loading | `טוען…` |

  (alternative rejected: a hint label with the level only, `רמז 2`; the total tells the student when the last
  hint came.)
- An answer that the server would refuse is not sent: `בדיקה` is disabled while the textarea is empty or holds only
  spaces, and the textarea has `maxlength` 1000. The server still checks. The client keeps its own named constant
  for 1000, because `shared/` holds types only (alternatives rejected: disable on empty only; no check in the
  client, so a 400 shows the general failure line).
- Enter in the textarea is a new line; only the `בדיקה` button sends (alternative rejected: Enter sends and
  Shift+Enter is a new line; it needs a key handler, and a phone keyboard has no Shift+Enter).
- Math inside Hebrew text is shown left to right by the client. Seen in headless Chromium on 2026-11-29: in a
  right-to-left paragraph `חשבו: 92 - 57` is drawn with 57 on the left and 92 on the right, and `47 + 38` as
  `38 + 47`; `3x + 4 = 19` stays whole because of the letter; a `dir="ltr"` span fixes the others. One pure
  function splits a text into Hebrew runs and math runs, and the template puts each math run in a `dir="ltr"`
  span. It covers the instructions and the messages of the LLM (alternatives rejected: direction marks in the
  content of the server, which does not cover what the LLM writes; leave it for task 4).

How this plan reads sections 6 and 12 where they give no detail:

- The feed gets the student's entry and the assistant's entry together, after the response (section 12: the
  client adds to the feed "after every response"). A failed request leaves nothing in the feed and the text stays
  in the textarea (alternative rejected: show the student's entry at once and take it back on a failure).
- While an action is pending the textarea is read-only and `התחלה מחדש` is disabled as well as the two buttons: a
  response of the old session must not land in a new feed (alternative rejected: cancel the request or compare
  session ids; more code for the same result).
- A checked answer clears the textarea. A help click leaves its text alone: the student may be in the middle of
  an answer.
- The exercise screen takes its exercise from `GET /api/exercises`: the contract has no route for one exercise.
  Each screen asks for the list itself; there is no cache.
- A path that is not `/` or `/exercise/:id` goes to `/`.
- The health check and the line for a missing key live in the shell, so the line is at the top of both screens.
  A health request that fails shows no line.
- The name in the header links to `/`: the way out of an unsolved exercise. The link `חזרה לרשימת התרגילים` shows
  only on a solved exercise and for an unknown id, so a test can read it as the sign of a solved exercise.
- Errors: `assistant_unavailable` shows `העוזר לא זמין כרגע.`; every other failure, `bad_request` and
  `exercise_solved` included, shows `משהו השתבש. נסו שוב.` The screen follows its own solved state, so
  `exercise_solved` is not expected.
- All the Hebrew sits in the templates, the status labels too, through `@switch`. The code holds none.
- One child component only, `TextWithMath`. Both routes load eagerly, the textarea is bound to a signal, and a
  screen subscribes once to the Observable that `ApiService` returns. The generic Angular guide prefers lazy
  routes, reactive forms and the async pipe; for two small screens they are more construct than the work needs
  (`.claude/rules/angular.md`: the simplest construct that works).
- The session id is `crypto.randomUUID()`: built into the browser, no dependency.
- No unit tests in the client: section 14 tests the screen through Playwright (task 4), and the gate of this task
  is the build.
- A commit carries `client/` and `dev/active/la-client/` (the task-plan skill: the folder of a task rides in the
  commits of that task).

## Files

Names and suffixes follow what the shell of task 1 uses (`app.ts` or `app.component.ts`).

```
client/src/index.html                        lang, dir, the title
client/src/styles.css                        the base look
client/src/app/app.*                         the shell: the header, the line for a missing key, the router outlet
client/src/app/app.config.ts                 the router with input binding, HttpClient
client/src/app/app.routes.ts                 `/`, `/exercise/:id`, anything else to `/`
client/src/app/api.service.ts                ApiService
client/src/app/list-screen/list-screen.*     the list screen
client/src/app/exercise-screen/exercise-screen.*   the exercise screen, the FeedEntry type, the two limits
client/src/app/text-with-math.ts             splitMathRuns and the TextWithMath component
```

## Phases

### Phase 1: ApiService and the list screen

- [ ] Gate: task 1 has landed. `shared/api.ts` exists and agrees with section 6 below (`PublicExercise`,
      `StudentAction`, `AssistantResponse`, the health response, the four statuses, the error codes);
      `package.json` has the `build` script; `client/` holds the shell on Angular 21 (section 12) and
      `node_modules` is installed; `.gitignore` also lists `.playwright-mcp/` (the Playwright MCP server writes
      snapshots there), `test-results/` and `playwright-report/`: task 1 writes those lines, and this task only
      checks them. Something missing or different: stop and ask Kfir.
- [ ] Write into `notes.md`: the Angular version, the type names of the contract, how the shell imports `shared/`
      (an alias or a relative path), the file naming of the shell, where `angular.json` and the proxy file sit.
- [ ] Check current Angular practice with the Angular CLI MCP server, before the first component: `list_projects`,
      then `get_best_practices` with the workspace path, then `search_documentation` with the version of the
      workspace (21) for `provideHttpClient`, `withComponentInputBinding`, `HttpErrorResponse` and zoneless change
      detection. Read `searchedVersion` in every result. An API that the installed version no longer has: use
      the current one and note it. A convention that differs from `.claude/rules/angular.md`: the rule file wins;
      note it.
- [ ] `git config user.name` is `Kfir Avraham`, `git config user.email` is `avraham.kfir.dev@gmail.com`,
      `git config core.hooksPath` is `.claude/hooks/git` (all three held on 2026-11-29).
- [ ] `client/src/index.html`: `lang="he"`, `dir="rtl"`, the title `עוזר למידה`.
- [ ] `app.config.ts`: `provideRouter(routes, withComponentInputBinding())` and `provideHttpClient()`.
- [ ] `ApiService` (`providedIn: 'root'`, `inject(HttpClient)`): `getHealth()`, `getExercises()`,
      `sendStudentAction(exerciseId, studentAction)`. Relative URLs under `/api`. The types come from
      `shared/api.ts` with `import type`; none is declared again. No other file uses `HttpClient`.
- [ ] The shell: the header with the name `עוזר למידה` as a link to `/`, then `<main>` with the router outlet.
      The placeholder content of the generated shell goes.
- [ ] The list screen on `/`: it asks for the exercises once. Three states, each a signal or a `computed()`:
      loading (`טוען…`), failed (`משהו השתבש. נסו שוב.`), loaded. Loaded shows the heading `תרגילים`, then for
      each subject a heading with `subjectName` and its exercises as links to `/exercise/:id` that show `title`.
      The grouping is a `computed()`; the order is the order the server returned.
- [ ] `styles.css`: the base look. A system font stack, calm colours with AA contrast, one visible
      `:focus-visible` outline for links, buttons and the textarea, one centred column with a maximum inline
      size, logical properties only.
- [ ] `npm run build` is green. Tick the steps, update `notes.md`.

Verify: `npm run build` (or `/check client/`)
Commit: `feat(client): the api service and the list screen` when green, with `-- client/ dev/active/la-client/`

### Phase 2: the exercise screen: the feed, the input, the two buttons, start over

The action route may not exist yet: this phase is built against the types of the contract and proven by the
build. The click-through is the tester's at the end of Phase 3, or task 4's.

- [ ] Angular CLI MCP server, `search_documentation` for what this screen needs: binding a textarea to a signal
      (and whether the recommended way needs a package that is not installed: then use the native `value` and
      `input` bindings; a new dependency is a question for Kfir), a route parameter as `input()`, `viewChild` with
      an effect after render for scrolling, and whether `@switch` has an exhaustive check in this version.
- [ ] `app.routes.ts`: `/exercise/:id` to the exercise screen, and any other path redirects to `/`.
- [ ] `text-with-math.ts`: the pure function `splitMathRuns(text)` and the small component `TextWithMath` (one
      `input.required<string>()`, the runs as a `computed()`, an inline template that puts a math run in
      `<span dir="ltr">`). A math run is numbers and `x` joined by `+`, `-` or `=`, with a sign allowed before a
      number; a number alone is not a run. The template adds no space of its own between runs: the spaces
      belong to the text. The cases it must get right:

      | text | math runs |
      |---|---|
      | `חשבו: 92 - 57` | `92 - 57` |
      | `חשבו: 47 + 38` | `47 + 38` |
      | `פתרו את המשוואה: 3x + 4 = 19` | `3x + 4 = 19` |
      | `כמה זה 90 - 50?` | `90 - 50` |
      | `נסו להציב x = -3` | `x = -3` |
      | `יש בתשובה 3 משפטים` | none |
      | `רמז 2 מתוך 3` | none |
- [ ] The exercise screen: `id` arrives as `input.required<string>()`. It asks for the exercises, and a
      `computed()` finds the one with this id. An unknown id shows `התרגיל לא נמצא.` and the link
      `חזרה לרשימת התרגילים`. Loading and a failed list show the same lines as the list screen.
- [ ] The top of the screen: the subject name, the title, and the instructions through `TextWithMath`.
- [ ] The state, all signals: `sessionId` (a `crypto.randomUUID()` made when the screen opens), `feed` (a list of
      `FeedEntry`), `answer` (the text of the textarea). `FeedEntry` is a union told apart by `kind`: the
      student's answer, the student's help request, the assistant's message with its status and help level.
      Each entry has a number from a counter, for `track`. The type is the client's own: it describes the
      screen, not the contract.
- [ ] The feed: `@for` with `track` on the number of the entry, `@switch` on `kind`. An answer shows the
      student's text with `dir="auto"`. A help request shows `ביקשתי רמז`. An assistant message shows its text
      through `TextWithMath`, with the label of its status: `נכון`, `בדרך הנכונה`, `עוד לא`, `לא הבנתי`; a null
      status is a hint and shows `רמז <help level> מתוך 3`. The feed is a live region (`role="log"`) and scrolls
      to its newest entry after each addition.
- [ ] The input: a `<label>` `התשובה שלכם` for one `<textarea dir="auto">` with `maxlength` from the constant
      `answerMaxLength` (1000). The highest help level (3) is the second named constant, `maxHelpLevel`.
- [ ] `בדיקה` (a real `<button>`, disabled while the text is empty or only spaces): sends
      `{ action: 'answer', sessionId, answer }` with the text trimmed. On the response it adds the answer entry
      and the assistant entry to the feed and clears the textarea.
- [ ] `רמז` (a real `<button>`): sends `{ action: 'help', sessionId }`. On the response it adds the help-request
      entry and the assistant entry, and leaves the textarea alone. The client sends no help level and no
      status: it shows the ones that came back.
- [ ] `התחלה מחדש`: a new `sessionId`, an empty feed, an empty textarea.
- [ ] `npm run build` is green. Tick the steps, update `notes.md`.

Verify: `npm run build` (or `/check client/`)
Commit: `feat(client): the exercise screen` when green, with `-- client/ dev/active/la-client/`

### Phase 3: the pending, error and solved states, the line for a missing key, the layout at 390 wide

- [ ] Pending: an `isPending` signal, true from the click to the response or the failure. While it is true the two
      buttons and `התחלה מחדש` are disabled, the textarea is read-only, and the feed ends with the line
      `העוזר חושב…`. The line is not a feed entry.
- [ ] A failed request: `assistant_unavailable` shows `העוזר לא זמין כרגע.`, anything else shows
      `משהו השתבש. נסו שוב.` The line sits by the input with `role="alert"`, the text of the textarea stays,
      nothing is added to the feed, and the next click clears the line. The error code is read from the body of
      the failed response as `unknown`, narrowed by checks; a cast with `as` is not a check.
- [ ] Solved: a response with the status `correct` sets an `isSolved` signal. The textarea and both buttons are
      disabled and the link `חזרה לרשימת התרגילים` shows. `התחלה מחדש` stays active and clears the solved state
      and any error line with the rest.
- [ ] The missing key: the shell asks for the health once. When `llm` is false it shows, at the top of every
      screen, `אין מפתח API. בדיקת התשובות במתמטיקה עובדת, העוזר לא.` A failed health request shows no line.
- [ ] The layout at 390 wide: one column; the textarea takes the full inline size; the two buttons sit side by
      side and are at least 44px high; a long word or a long expression in the feed wraps
      (`overflow-wrap: anywhere`) and the page never scrolls sideways; line breaks in an answer and in a message
      are kept. Logical properties only: no `left`, no `right`.
- [ ] The look, at both widths: the student's entries and the assistant's entries can be told apart without
      colour alone; a status is always a text label; a disabled button looks disabled; the focus outline is
      visible on the links, the textarea and the three buttons.
- [ ] `npm run build` is green.
- [ ] Do the routes exist? `server/app.ts` answers `GET /api/exercises` and `POST /api/exercises/:id/actions`,
      and the server task has committed them.
      - They do: make sure nothing listens on 3000 or 4200 (the server session may hold them: then ask Kfir),
        run `npm run dev`, and hand the flow below to the tester agent with
        `dev/active/la-client/screenshots/` as the place for the screenshots. Stop the dev servers after. Fix
        what it finds in `client/`, build again.
      - They do not: write into `notes.md` that the look at 1280 and at 390 wide moves to task 4, with the flow
        below.
- [ ] Tick the steps, update `notes.md`.

Verify: `npm run build` (or `/check client/`)
Commit: `feat(client): pending, error and solved states, and the narrow layout` when green, with
`-- client/ dev/active/la-client/`

The flow for the tester, at http://localhost:4200, at 1280 and then at 390 wide. It works with and without a key.

1. `/`: the heading `תרגילים`, the exercises under the names of their subjects. Without a key, the line
   `אין מפתח API. בדיקת התשובות במתמטיקה עובדת, העוזר לא.` at the top.
2. Open the exercise `חשבו: 92 - 57`: in the instructions 92 stands to the left of 57.
3. `בדיקה` is disabled while the textarea is empty. Type `40`, click `בדיקה`: the feed shows `40`, then a message
   with the label `עוד לא`; the textarea is empty.
4. Type `30 + 5`, click `בדיקה`: the label `בדרך הנכונה`.
5. Click `רמז`. With a key: `ביקשתי רמז`, then a message with the label `רמז 1 מתוך 3`, and no 35 in it. Without
   a key: `העוזר לא זמין כרגע.` and nothing new in the feed.
6. Type `35`, click `בדיקה`: the label `נכון`; the textarea and the two buttons are disabled; the link
   `חזרה לרשימת התרגילים` shows.
7. Click `התחלה מחדש`: the feed is empty and the textarea can be typed in.
8. `/exercise/no-such-id`: `התרגיל לא נמצא.` and the link back to the list.

## Risks

- The contract of task 1 differs from section 6, or lacks a type the client needs: the gate of Phase 1 stops the
  work; ask Kfir. The architecture wins over the copy below.
- The server session works in the same folder: verify with `npm run build` only, never `npm run check`; commit by
  path, never `git add -A`; a failure in a path this task does not own goes to Kfir.
- A change the client needs outside `client/` (the proxy or `angular.json` if they sit at the root, a root
  `tsconfig`, a dependency such as `@angular/forms`): stop and ask.
- Change detection is zoneless: a plain field that changes in a callback does not redraw. Every value a template
  shows is a signal.
- Section 12 names Angular 21 (LTS), and the latest on npm on 2026-11-29 is 22.3.0: the guide that the MCP server
  gives without a workspace path describes the newest version, not this one. Call `get_best_practices` with the
  workspace path and `search_documentation` with version 21, read `searchedVersion` (the search falls back to
  v20 for a version it does not know), and let the build decide when an API is in doubt.
- `splitMathRuns` is a pattern with no unit test in this task. Its cases are the table of Phase 2, and the
  tester sees the result on the screen. Rollback: `TextWithMath` shows the text as one run.
- `crypto.randomUUID()` needs a secure context: fine on localhost, missing on a plain-http address of the local
  network. Look at 390 wide through the viewport of the browser, not from a phone.
- The tester agent starts no server and needs the browser of the Playwright MCP server. It was missing on
  2026-11-29 and was installed that day with `npx @playwright/mcp install-browser chrome-for-testing`; the same
  error after an update of the MCP server has the same fix. The MCP server writes its snapshots into
  `.playwright-mcp/` at the root: task 1 lists that folder in `.gitignore`, and the gate of Phase 1 checks it.
- A spec file of the generated shell goes stale when the shell changes. No script of this task runs it; if the
  build trips on it, delete it and note it.
- Time: the submission is due on 2026-11-30 at 09:00. Three phases, nothing beyond them.

## Out of scope

- `server/**`, `shared/**`, `tests/**` and every root file: stop and ask.
- `README.md` and `ARCHITECTURE-SUMMARY.md`: Kfir's text.
- The E2E tests of the screens (`tests/e2e/`, task 4) and unit tests in the client.
- A free chat, streaming of the message, sending the history, a help level or a status from the client.
- Keeping a session over a reload of the page: a reload is a new session, as section 11 says.
- A state library, NgModules, a UI or CSS library, an i18n library, any new dependency.
- A dark theme, animations, a keyboard shortcut for `בדיקה`.

## Architecture (copied from ARCHITECTURE.md)

## 6. The contract (`shared/api.ts`)

`shared/` holds types only and no data: the Angular bundle imports from it, so anything placed there can reach
the browser.

`GET /api/exercises` returns a list of `PublicExercise`:

| field | type | meaning |
|---|---|---|
| `id` | string | for example `equation-1` |
| `subjectId` | string | for example `math` |
| `subjectName` | string | shown to the student |
| `title` | string | shown to the student |
| `instructions` | string | the text of the exercise |

`POST /api/exercises/:id/actions` takes a `StudentAction`, a union of two shapes told apart by `action`:

| `action` | other fields | meaning |
|---|---|---|
| `answer` | `sessionId`, `answer` | the student sent an answer or a step on the way |
| `help` | `sessionId` | the student clicked help; there is no text |

and returns an `AssistantResponse`, the same shape for every subject:

| field | type | meaning |
|---|---|---|
| `status` | `correct`, `partial`, `incorrect`, `unclear`, or null | null after a help click |
| `message` | string | what the assistant says, in Hebrew |
| `helpLevel` | number | 0 to 3 |

What a status means:

| status | in math | in English and science |
|---|---|---|
| `correct` | the final answer; the exercise is solved | every criterion is met; the exercise is solved |
| `partial` | a correct step on the way | some of the criteria are met |
| `incorrect` | a wrong answer or a wrong step | no criterion is met |
| `unclear` | the validator cannot read the text | not used |

`GET /api/health` returns `status: 'ok'` and `llm`, false when no key is set.

Errors are always `{ "error": "<code>" }`:

| code | http | when |
|---|---|---|
| `bad_request` | 400 | `sessionId` is not a string of 1 to 64 characters; `action` is unknown; an answer is empty or longer than 1000 characters |
| `exercise_not_found` | 404 | no exercise has this id |
| `exercise_solved` | 409 | an action on an exercise that is already solved |
| `assistant_unavailable` | 503 | the action needs the LLM and there is no key, or the call failed |
| `not_found` | 404 | any other `/api` path |
| `server_error` | 500 | anything else |

## 12. The client (`client/`)

- Angular 21 (LTS): standalone components, signals, `HttpClient`. Two routes: `/` and `/exercise/:id`.
- `ApiService`: health, the list of exercises, send an action.
- The list screen: the exercises, grouped by subject.
- The exercise screen: the instructions at the top; the feed; at the bottom one textarea (`dir="auto"`) and
  two buttons, `בדיקה` and `רמז`; `התחלה מחדש` starts a new session.
- The feed shows, in order: each answer of the student, each help request, each assistant message with the
  label of its status: `נכון`, `בדרך הנכונה`, `עוד לא`, `לא הבנתי`. A hint shows its level.
- State: the feed is a signal that the client adds to after every response. The server keeps its own copy for
  the LLM; the client never sends history.
- While an action is pending the buttons are disabled and the feed shows `העוזר חושב…`. A failed request shows
  `משהו השתבש. נסו שוב.` and keeps the text. `assistant_unavailable` shows `העוזר לא זמין כרגע.`
- A solved exercise disables the input and shows a link back to the list.
- When `health.llm` is false, a line at the top: `אין מפתח API. בדיקת התשובות במתמטיקה עובדת, העוזר לא.`
- `lang="he"`, `dir="rtl"`, logical CSS, a plain and calm look, visible focus, usable at 390 wide.

