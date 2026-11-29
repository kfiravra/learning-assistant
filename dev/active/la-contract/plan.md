# The skeleton and the contract
Created: 2026-11-29 · Task 1 of ARCHITECTURE.md section 16
Owns: the root files (`package.json`, `package-lock.json`, `tsconfig.json`, `.prettierrc`, `playwright.config.ts`,
`.gitignore`, `.env.example`, and two phrases of `ARCHITECTURE.md`), `shared/`, the shells of `server/`
(`config.ts`, `app.ts`, `index.ts`) and of `client/`, one test file `tests/server/api.test.ts`, and
`dev/active/la-contract/`. The task edits and commits nothing else.
Verify: `npm run check`; `npm start` answers `/api/health` and serves the page; `git status` shows no `.env`.

## Goal

After this task one `npm install` gives the server task, the client task and the delivery task everything they
need, so that none of them touches a root file: every dependency, every script of section 13, the complete
contract in `shared/api.ts`, a server that reads its configuration, answers `GET /api/health` and serves the
client build, and an empty Angular application that builds and shows the health. It comes first because tasks
2 and 3 run at the same time in one folder: what they share has to exist and be frozen before they start.

## Decisions

Kfir's answers, 2026-11-29:

- Angular: 21.2 (LTS), not 22.3 (why: Angular 22 refuses Node below 22.22.3 / 24.15, this machine has 22.16.0
  and section 13 says "Node 22.12 or newer"; with 21 any Node 22.12+ runs `npm start`. Rejected: 22.3 with a
  Node upgrade here and a higher floor for the reviewer).
- `npm run dev` runs its two processes with `concurrently` (why: one line, works on Windows, Ctrl+C stops
  both. Rejected: a `dev.mjs` file; a shell `&`).
- The Playwright browser is a separate command, `npx playwright install chromium`; no `postinstall`, no
  `pree2e` (why: `npm install` stays small for a reviewer who only runs `npm start`). The command goes into
  `notes.md` for Kfir's README.
- `npm test` is green at the gate through one real test: this task also owns `tests/server/api.test.ts`
  (health with and without a key, an unknown `/api` path), written test-first. Task 2 takes the file over.
  Rejected: `passWithNoTests` in the frozen script.
- The Angular workspace lives inside `client/` (`angular.json`, `tsconfig.json`, `tsconfig.app.json`,
  `proxy.conf.json`) and has no `package.json` of its own; the root scripts run `cd client && ng ...`. Why: the
  client task owns every Angular setting, so nothing it needs is frozen. Rejected: `angular.json` at the root.
- Prettier stays (the `ng new` of Angular 21 brings it, and the post-edit hook formats with it). Its
  configuration is one `.prettierrc` at the root, so all four areas are formatted the same way.
- `ARCHITECTURE.md` follows these answers in two phrases: section 12 says `Angular 21 (LTS)`, and the
  dependency list of section 16 gains `concurrently` and Prettier. Both were edited in the planning session
  at Kfir's word and are uncommitted; phase 1 commits them.

Decided by facts (a throwaway install in the scratchpad on Node 22.16.0 and npm 10.9.2, the npm a reviewer on
Node 22 has):

- Vitest is `~4.0.18`, on purpose not 4.1 and not 5. Vitest 5 fails with `ERESOLVE` against Angular 21 (its
  builder accepts `^4.0.8`). Vitest 4.1 accepts Vite 8, and npm 10 then crashes while resolving
  (`Cannot read properties of null (reading 'edgesOut')`); 4.0 accepts Vite 6 and 7 only and shares Vite
  7.3.8 with the Angular builder. Do not widen this range.
- TypeScript is `~5.9.2` for both sides: one install has one TypeScript, and Angular 21 accepts `>=5.9 <6.0`.
- The repository is ESM (`"type": "module"`); relative imports have no extension; the root `tsconfig.json`
  uses `module: preserve` and `moduleResolution: bundler`. `tsx`, Vitest and `tsc` all accept that.
  `verbatimModuleSyntax` makes the compiler insist on `import type` for the contract, so the rule is checked
  by code.
- The client imports the contract by a relative path (`../../../shared/api`); no path alias (an alias would
  need its own setting in `tsx`, in Vitest and in Angular).
- No Vitest configuration file: `vitest run --dir tests/server` and `--dir tests/live` are enough.
- The Playwright configuration that this task writes starts test code under `tests/e2e/`, not `npm start`:
  `tsx tests/e2e/server.ts`, a server with a fake LLM, which task 4 writes. It does not reuse a server that
  is already running, so an E2E run can never reach a server that holds a real key. `npm run e2e` builds the
  client first, then runs Playwright (Kfir, 2026-11-29). The configuration also needs a `testDir`: without
  it Playwright collects the Vitest files too.
- `.gitignore` also lists what the browser tools write: `.playwright-mcp/` (the Playwright MCP server of the
  tester agent), `test-results/` and `playwright-report/` (Kfir, 2026-11-29).
- `npm run e2e` and `npm run test:live` exist after this task and end with "no tests found" until task 4.
  The gate does not run them.
- `createApp` gets what `index.ts` gives it. In the shell that is one fact, `llmAvailable`; task 2 replaces
  it with the LLM object or `null` (`.claude/rules/server.md`) and changes the test with it.
- The default of `OPENAI_MODEL` lives in `server/config.ts` only; `.env.example` names the variable without a
  value. Task 1 reads the current OpenAI documentation for one thing, a small current model, and writes the
  source into `notes.md`; task 2 confirms it when it writes `llm.ts` (section 9) and can change it without
  touching a frozen file.
- The names that section 6 does not give: `AnswerStatus`, `HealthResponse`, `ErrorCode`, `ErrorResponse`.
  Section 6 names `PublicExercise`, `StudentAction` and `AssistantResponse`. `helpLevel` is `number`, as its
  table says. The HTTP number of an error code is data and stays in the server.
- `angular.json` gets `"cli": { "analytics": false }`: without it the first `ng build` on a reviewer's
  machine can stop on a question about usage data, inside `npm start`.
- The client build stays where the CLI puts it, `client/dist/client/browser`; the server serves that folder.
- The page of the shell (task 3 replaces it): the heading `עוזר למידה` and one line from the health:
  `העוזר זמין.` when `llm` is true; `אין מפתח API. בדיקת התשובות במתמטיקה עובדת, העוזר לא.` when it is
  false (the sentence of section 12); `אין חיבור לשרת.` when the request fails.

What the scratchpad install proved, so it is not a risk any more: `npm install` and `npm ci` are clean on npm
10 (476 packages); `tsc --noEmit`, Vitest with supertest and no configuration file, and `tsx` with
extensionless ESM imports and `import.meta.dirname` work; `ng build` and `ng serve` run from `client/` with no
`package.json` there and with a type imported from `shared/`; Express 5 with `'/{*splat}'` serves `index.html`
for `/` and `/exercise/equation-1`, the bundle as JavaScript, and `{"error":"not_found"}` for `/api/nope`;
Playwright loads the configuration below. Resolved versions: Angular 21.2.26 (CLI and builder 21.2.31),
TypeScript 5.9.3, Express 5.3.0, openai 7.65.0, dotenv 18.0.10, tsx 4.23.15, Vitest 4.0.18, Vite 7.3.8,
supertest 7.3.2, Playwright 1.65.1, concurrently 10.0.7, Prettier 3.10.1.

## Phases

### Phase 1: the install, the scripts and the contract

- [x] Start clean: `git status --short` shows only `dev/` and `ARCHITECTURE.md`; `node --version` is 22.12 or
      newer; nothing listens on 3000 or 4200; there is no `.env`.
- [x] `git diff ARCHITECTURE.md`: this task's hunks are the phrase of section 12 (`Angular 21 (LTS)`) and the
      list of section 16 (`concurrently`, Prettier). Any other hunk is not this task's (on 2026-11-29 other
      planning sessions changed sections 7 and 8): ask Kfir whether the commit of this phase carries it,
      because `git commit -- ARCHITECTURE.md` takes the whole file.
- [x] Write `package.json`:

  ```json
  {
    "name": "learning-assistant",
    "version": "1.0.0",
    "private": true,
    "type": "module",
    "engines": {
      "node": ">=22.12"
    },
    "scripts": {
      "start": "npm run build && tsx server/index.ts",
      "dev": "concurrently --kill-others --names server,client \"tsx watch server/index.ts\" \"cd client && ng serve\"",
      "test": "vitest run --dir tests/server",
      "test:live": "vitest run --dir tests/live",
      "e2e": "npm run build && playwright test",
      "typecheck": "tsc --noEmit",
      "build": "cd client && ng build",
      "check": "npm run typecheck && npm test && npm run build"
    },
    "dependencies": {
      "@angular/common": "^21.2.0",
      "@angular/compiler": "^21.2.0",
      "@angular/core": "^21.2.0",
      "@angular/forms": "^21.2.0",
      "@angular/platform-browser": "^21.2.0",
      "@angular/router": "^21.2.0",
      "dotenv": "^18.0.10",
      "express": "^5.3.0",
      "openai": "^7.65.0",
      "rxjs": "~7.8.0",
      "tslib": "^2.3.0",
      "tsx": "^4.23.15"
    },
    "devDependencies": {
      "@angular/build": "^21.2.31",
      "@angular/cli": "^21.2.31",
      "@angular/compiler-cli": "^21.2.0",
      "@playwright/test": "^1.65.1",
      "@types/express": "^5.0.6",
      "@types/node": "^22.12.0",
      "@types/supertest": "^7.2.1",
      "concurrently": "^10.0.7",
      "prettier": "^3.8.1",
      "supertest": "^7.3.2",
      "typescript": "~5.9.2",
      "vitest": "~4.0.18"
    }
  }
  ```

- [x] Write `tsconfig.json` (the server, `shared/` and the tests; the client has its own):

  ```json
  {
    "compilerOptions": {
      "target": "ES2023",
      "module": "preserve",
      "moduleResolution": "bundler",
      "strict": true,
      "noImplicitOverride": true,
      "noImplicitReturns": true,
      "noFallthroughCasesInSwitch": true,
      "verbatimModuleSyntax": true,
      "noEmit": true,
      "skipLibCheck": true,
      "types": ["node"]
    },
    "include": ["server", "shared", "tests", "playwright.config.ts"]
  }
  ```

- [x] Write `.prettierrc` (what `ng new` generates, moved to the root):

  ```json
  {
    "printWidth": 100,
    "singleQuote": true,
    "overrides": [
      {
        "files": "*.html",
        "options": {
          "parser": "angular"
        }
      }
    ]
  }
  ```

- [x] `.gitignore`: keep its four lines and add `client/dist/`, `client/.angular/`, `.playwright-mcp/`,
      `test-results/` and `playwright-report/`.
- [x] Write `.env.example`:

  ```
  # Copy this file to .env and put the key in it. .env is never committed.
  OPENAI_API_KEY=

  # Optional. The defaults are in server/config.ts.
  # OPENAI_MODEL=
  # PORT=3000
  # LLM_TIMEOUT_MS=20000
  ```

- [x] `npm install`: it ends without `ERESOLVE` and without a crash, and writes `package-lock.json`. If it
      does not, stop and ask: the dependency list is Kfir's.
- [x] `npx playwright install chromium` (Playwright 1.65.1 needs the builds `chromium-1255` and
      `chromium_headless_shell-1255`; the cache of this machine has older ones). If it asks for system
      packages, stop and tell Kfir: `sudo` is denied here.
- [x] Write `shared/api.ts`, complete per section 6, types only:

  ```ts
  // Types only: the Angular bundle imports this file, so anything placed here can reach the browser.

  export interface PublicExercise {
    id: string;
    subjectId: string;
    subjectName: string;
    title: string;
    instructions: string;
  }

  export type StudentAction =
    | { action: 'answer'; sessionId: string; answer: string }
    | { action: 'help'; sessionId: string };

  export type AnswerStatus = 'correct' | 'partial' | 'incorrect' | 'unclear';

  export interface AssistantResponse {
    /** null after a help click */
    status: AnswerStatus | null;
    message: string;
    /** 0 to 3 */
    helpLevel: number;
  }

  export interface HealthResponse {
    status: 'ok';
    /** false when no key is set */
    llm: boolean;
  }

  export type ErrorCode =
    | 'bad_request'
    | 'exercise_not_found'
    | 'exercise_solved'
    | 'assistant_unavailable'
    | 'not_found'
    | 'server_error';

  export interface ErrorResponse {
    error: ErrorCode;
  }
  ```

- [x] Write `playwright.config.ts`:

  ```ts
  import { defineConfig, devices } from '@playwright/test';

  export default defineConfig({
    testDir: 'tests/e2e',
    use: { baseURL: 'http://localhost:3000' },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
      // Test code that passes the fake LLM into the application; task 4 writes it.
      command: 'tsx tests/e2e/server.ts',
      url: 'http://localhost:3000/api/health',
      // Never an already running server: it may hold a real key.
      reuseExistingServer: false,
    },
  });
  ```

- [x] Read `shared/api.ts` once against the tables of section 6 below: every field, every status, every
      error code.

Verify: `npm run typecheck` is green; `npm run` lists the eight scripts of section 13; `git check-ignore -v .env`
names the rule and `git status --short` shows no `.env`. `npm run check` is still red here (there is no client
yet): that is expected until phase 3.
Commit: `chore(root): one install, every script and the contract` when green. `git add` the new files by path
first (`git commit -- <path>` does not take an untracked file), then commit with
`-- package.json package-lock.json tsconfig.json .prettierrc .gitignore .env.example playwright.config.ts shared ARCHITECTURE.md dev/active/la-contract`.

### Phase 2: the server shell

- [ ] Read `.claude/rules/server.md`. With context7, check two things in the current documentation and note
      them in `notes.md`: Express 5 (the fallback path `'/{*splat}'`, `res.sendFile` with a full path) and
      dotenv 18 (`config({ quiet: true })`: since version 17 it prints a line at start unless told not to).
- [ ] Red first (`/tdd`): `tests/server/api.test.ts` with supertest on `createApp`, no `listen`:
      `GET /api/health` is 200 `{ status: 'ok', llm: false }` without a key and `llm: true` with one;
      `GET /api/nope` is 404 `{ error: 'not_found' }`. Run `npm test` and see it fail.
- [ ] `server/app.ts`: `createApp({ llmAvailable })`, in the order of server.md: `express.json()`,
      `GET /api/health`, `not_found` for any other `/api` path, the static files of
      `client/dist/client/browser` (a path that starts at `import.meta.dirname`), the fallback `'/{*splat}'`
      that sends `index.html`, the error handler with four parameters (`server_error`, `console.error`,
      nothing of the exception to the browser). The responses are typed with `import type` from
      `shared/api`. Run `npm test` and see it pass.
- [ ] `server/config.ts`: loads `.env` with dotenv, quietly, and exports the four values: the key (`null`
      when it is missing or empty), the model, the port (3000) and the LLM timeout (20000). The defaults are
      named constants; a number that does not parse falls back to its default. This is the only file that
      reads `process.env`, and nothing prints the key.
- [ ] The default of `OPENAI_MODEL`: read the model list in the current OpenAI documentation (context7, not
      memory), choose a small current model, write it as the constant in `server/config.ts` and write the
      source and the date into `notes.md` for task 2.
- [ ] `server/index.ts`: reads the configuration, builds the application, listens on the port, and logs one
      line with the address and whether the LLM is available. The only file that may `console.log`.

Verify: `npm run typecheck` and `npm test` are green; the print guard is silent
(`bash .claude/hooks/print-guard.sh --all`). Then `npx tsx server/index.ts` in the background:
`curl -s localhost:3000/api/health` gives `{"status":"ok","llm":false}` and
`curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/nope` gives 404. Stop the server and see that port
3000 is free.
Commit: `feat(server): the shell with the configuration and the health route` when green, with
`-- server tests/server/api.test.ts dev/active/la-contract`.

### Phase 3: the client shell

- [ ] Read `.claude/rules/angular.md`.
- [ ] Generate the application outside the repository (inside it `ng new` would write a second
      `package.json`), in the scratchpad:
      `npx -y @angular/cli@21.2.31 new client --skip-install --skip-git --skip-tests --style css --ssr false --ai-config none --defaults --interactive=false`.
      Copy into `client/` only `angular.json`, `tsconfig.json`, `tsconfig.app.json`, `public/` and `src/`.
      Do not copy `package.json`, `.gitignore`, `.prettierrc`, `.editorconfig`, `README.md`, `.vscode/` and
      `tsconfig.spec.json` (section 14 has no client unit tests).
- [ ] `client/angular.json`: `$schema` points at `../node_modules/...`; `"cli"` gets `"analytics": false`;
      the `serve` target gets `"options": { "proxyConfig": "proxy.conf.json" }`. Nothing else changes.
- [ ] Angular CLI MCP server: `list_projects` (it finds `client/angular.json`), then `get_best_practices`
      with that workspace path, then `search_documentation` for the proxy file of the dev server and for
      the simplest way to show an HTTP response through a signal. Note the choice in `notes.md`.
- [ ] `client/proxy.conf.json`: `/api/**` goes to `http://localhost:3000`.
- [ ] `client/src/index.html`: `lang="he"`, `dir="rtl"`, the title `עוזר למידה`.
- [ ] `client/src/app/app.config.ts`: add `provideHttpClient()`. The routes stay empty: they are task 3's.
- [ ] `client/src/app/api.service.ts`: `ApiService` with `health()` only, the one place that uses
      `HttpClient`; `HealthResponse` comes with `import type` from `../../../shared/api`.
- [ ] `client/src/app/app.ts`, `app.html`, `app.css` and `src/styles.css`: replace the generated placeholder
      page with the heading and the one health line of the Decisions; every value the template shows is a
      signal; `OnPush`; `inject()`; `@if`; logical CSS only; readable at 390 wide.

Verify: `npm run build` is green and `client/dist/client/browser/index.html` exists. Then `npm run dev`:
`curl -s localhost:4200/api/health` answers through the proxy, and the tester agent looks at
http://localhost:4200 at 1280 and at 390 wide (the heading, the line `אין מפתח API...`, right to left, no
horizontal scroll). Stop both processes and see that 3000 and 4200 are free.
Commit: `feat(client): the empty Angular application that shows the health` when green, with
`-- client dev/active/la-contract`.

### Phase 4: the gate and the freeze

- [ ] `npm run check` is green: the type check, the unit tests and the client build.
- [ ] `npm start`, then: `curl -s localhost:3000/api/health` gives `{"status":"ok","llm":false}`;
      `curl -s localhost:3000/` and `curl -s localhost:3000/exercise/equation-1` both give the page (they
      contain `<app-root`); `curl -s localhost:3000/api/nope` gives `{"error":"not_found"}` with 404. Stop
      the server and see that port 3000 is free.
- [ ] `git status --short` shows no `.env` and nothing of `node_modules`, `client/dist`, `client/.angular`,
      `.playwright-mcp`, `test-results` or `playwright-report`.
- [ ] A fresh clone in the scratchpad (`git clone . <scratchpad>/fresh`): `npm ci` and `npm run check` are
      green there. It proves the lock file on npm 10 before the root files freeze.
- [ ] `npx playwright test --list` reads the configuration and reports no tests (it exits 1: expected until
      task 4).
- [ ] Ask Kfir whether he wants `/phase-review shared` on the contract before the freeze (the skill is
      his to invoke). A finding gets its own commit, `fix(shared): ...`.
- [ ] `notes.md`: the freeze line with the commit, and the hand-over: for task 2 the signature of
      `createApp`, the test file it takes over and the source of the model default; for task 3 the
      `ApiService`, the proxy and the build folder; for task 4 the command of `webServer`
      (`tsx tests/e2e/server.ts`) and the browser command; for Kfir's README the Node floor (22.12), the
      command `npx playwright install chromium`, Angular 21 and why, and the Vitest range and why.
- [ ] Tell Kfir: the gate passed, the root files and `shared/api.ts` are frozen, tasks 2 and 3 can start.

Verify: the three lines of the gate, exactly: `npm run check` is green; `npm start` answers `/api/health` and
serves the page; `git status` shows no `.env`.
Commit: `chore(contract): the gate passed, the root files and the contract are frozen` when green, with
`-- dev/active/la-contract`.

## Risks

- `npm run check` is red until phase 3, and the Stop hook runs it as soon as a root file is touched: a stop
  in phase 1 or 2 reports that failure once. Work through the phases in one go; the report is not a bug to
  fix.
- A newer Vitest or Angular "because it is the latest" breaks the install on npm 10 or the Node floor of
  section 13: the ranges above are decisions. A change is Kfir's.
- Other sessions wrote `dev/active/la-server`, `la-client` and `la-delivery` in the same folder, and one of
  them changed `ARCHITECTURE.md`. Commit by path only, and read `git diff ARCHITECTURE.md` before phase 1's
  commit.
- The Chromium download can fail behind a proxy or ask for system packages on WSL: stop and tell Kfir. The
  gate of this task does not need the browser; task 4 does.
- A server left running on 3000 or 4200 fails the next start: every Verify ends by stopping what it started
  and checking the ports.
- After the gate a wrong name in `shared/api.ts` costs both tasks a stop: read it against section 6 in phase
  1, and offer the review in phase 4.
- A copied section below and `ARCHITECTURE.md` disagree: the architecture wins. Stop and ask.

## Out of scope

- The exercises routes, the validation of a request, `bad_request` for a body that is not JSON, the engine,
  the sessions, the subjects, `llm.ts` and the call to OpenAI: task 2.
- The two screens, the routes, `withComponentInputBinding()`, the rest of `ApiService` and the look: task 3.
- `tests/e2e/**` (with `tests/e2e/server.ts`), `tests/live/**`, the time limits of the live tests and
  `docs/scenarios.md`: task 4.
- `README.md` and `ARCHITECTURE-SUMMARY.md`: Kfir's text.
- A linter, a path alias, a Vitest configuration file, client unit tests, any script that section 13 does
  not list.
- Sections of `ARCHITECTURE.md` other than the two phrases named above.

## Architecture (copied from ARCHITECTURE.md)

## 5. Repository layout

```
ARCHITECTURE.md        this file
README.md              Kfir's text: how to install, configure and run
ARCHITECTURE-SUMMARY.md   Kfir's text: the answers to deliverables 3 to 6
.claude/               the harness of Claude Code: CLAUDE.md, rules, skills, agents, hooks
.mcp.json              the MCP servers of the harness: Playwright, context7, Angular CLI
dev/                   the kickoff brief, and the task plans with their notes
package.json           one install, all scripts
.env.example           OPENAI_API_KEY, OPENAI_MODEL, PORT, LLM_TIMEOUT_MS
shared/api.ts          the contract: the types both sides import
server/
  index.ts             reads the config, builds the app, listens
  app.ts               routes, validation, error handler, serves the client build
  config.ts            environment variables
  engine/
    engine.ts          handleAction: one student action, start to end
    prompt.ts          builds the messages for the LLM
    session.ts         the sessions in memory, the help level
    llm.ts             the OpenAI client behind a small interface
    tutor-rules.md     the fixed rules of the tutor, for every subject
  subjects/
    index.ts           the list of subjects
    subject.ts         the Subject and Exercise types
    math/              subject.ts, guidelines.md, validator.ts
    english/           subject.ts, guidelines.md, guard.ts
    science/           subject.ts, guidelines.md
client/                the Angular application
tests/server/          Vitest: validator, guards, session, engine, API (a fake LLM)
tests/live/            Vitest: the scenarios against the real model (needs the key)
tests/e2e/             Playwright: the flows in a browser (a fake LLM)
docs/scenarios.md      what the real model answered, written by the live tests
```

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

## 13. Running

- Copy `.env.example` to `.env` and put the key in it. The key is read in `server/config.ts` only; it is never
  logged, printed, sent to the browser or committed.
- `npm start` builds the client and starts the server; the server serves the API and the client build on
  `PORT` (3000).
- `npm run dev`: the server with watch, and the Angular dev server with a proxy for `/api`.
- `npm test`: the unit and API tests. `npm run test:live`: the scenarios against the real model; it needs the
  key. `npm run e2e`: Playwright. `npm run typecheck`: the server, `shared/` and the tests. `npm run build`:
  the client. `npm run check`: typecheck, unit tests and build.
- Node 22.12 or newer. TypeScript on both sides. The server runs with `tsx`, with no compile step.

