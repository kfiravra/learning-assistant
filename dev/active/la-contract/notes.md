# The skeleton and the contract notes

## State

Phases 1 to 3 done on the branch `feat/contract`: one install, the eight scripts, the contract, a server that
reads its configuration and answers `GET /api/health`, and an Angular application that builds and shows the
health. Phase 4, the gate, not started.

## Next

1. Phase 4, first step: `npm run check`, then `npm start` and the four `curl` checks.

## Blockers

(none)

## Last reviewed

- 2026-11-29 the tester agent, the shell page on http://localhost:4200 at 1280 and at 390: every expectation
  held. Screenshots: `screenshots/shell-1280.png`, `screenshots/shell-390.png`,
  `screenshots/exercise-route-1280.png`.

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
- 2026-11-29 phase 2, the documentation checks (context7). Express 5, the migration guide
  (expressjs.com/en/guide/migrating-5): a wildcard needs a name, `'/*splat'` does not match the root and
  `'/{*splat}'` does. The same page says that `res.sendFile` with a full path answers 404 when a folder of
  that path starts with a dot, unless `dotfiles: 'allow'` is passed, and that with `root` only the part
  below the root is checked. dotenv 18.0.9 README: `config({ quiet: true })` suppresses the line it prints at
  start.
- 2026-11-29 decision, phase 2: the fallback sends `index.html` with the `root` option, not a full path.
  `.claude/rules/server.md` allows both; a full path would answer 404 in a clone or a git worktree that lives
  under a hidden folder (`.claude/worktrees/` is one, and section 16 runs tasks 2 and 3 in worktrees).
- 2026-11-29 the default of `OPENAI_MODEL` is `gpt-6-luna`, the constant `defaultOpenAiModel` of
  `server/config.ts`. Source, read on 2026-11-29 through context7: the model catalog
  (developers.openai.com/api/docs/models: "GPT-6 Luna: our most efficient model for focused, high-volume
  tasks"), the model selection guide (developers.openai.com/api/docs/guides/model-selection: "Use GPT-6 Luna
  for small, repeatable tasks") and the changelog of 2026-09-22 (the id `gpt-6-luna`, text through the
  Responses and Chat Completions APIs, $0.10 input and $0.50 output per 1M tokens). `gpt-4o-mini`,
  `gpt-5-mini` and `gpt-5.4-nano` are marked deprecated there. For task 2 to confirm when it writes `llm.ts`:
  Luna is a reasoning model, `reasoning.effort` goes from `none` to `max` and defaults to `medium`, which
  counts against `LLM_TIMEOUT_MS`; the Structured Outputs guide lists support as "`gpt-4o-mini`,
  `gpt-4o-2024-08-06`, and later" and does not name Luna. The other candidate is `gpt-6.1-terra` (the docs
  recommend it for new low-latency, high-volume work and for natural writing).
- 2026-11-29 phase 2, what the code does that the plan does not spell out. `server/config.ts` exports four
  constants: `openAiApiKey` (`string | null`), `openAiModel`, `port`, `llmTimeoutMs`; a number is accepted
  only as a positive integer. `server/index.ts` throws the error that Express 5 passes to the callback of
  `listen` (a taken port), so it never logs "Listening" on a server that did not start. Without a client
  build `GET /` on 3000 answers 500 `server_error` and logs the `ENOENT`: `npm start` always builds first,
  and in `npm run dev` the page is on 4200.
- 2026-11-29 the audit of `npm install`: the one critical finding is `vitest` through `@vitest/mocker` (a file
  can be read when the Vitest UI server listens; nothing here starts it), fixed only above the 4.0 range that
  the Decisions hold. The other direct one is `@angular/cli` through `pacote`, moderate.
- 2026-11-29 phase 3, the generated application: `ng new` 21.2.31 in the scratchpad, with the flags of the
  plan. Copied into `client/`: `angular.json`, `tsconfig.json`, `tsconfig.app.json`, `public/` and `src/`.
  With `--skip-tests` the generated `angular.json` has no `test` target, and the generated `.prettierrc` is
  identical to the one at the root. `angular.json` changed in three places only: `$schema`, `analytics`,
  `proxyConfig`.
- 2026-11-29 phase 3, the Angular CLI MCP server. `list_projects`: one workspace, `client/angular.json`,
  framework 21. The proxy (v21.angular.dev/tools/cli/serve#proxying-to-a-backend-server): with the Vite dev
  server `/api/**` matches every path below `/api`, `/api` alone matches only itself, and a change needs a
  restart of `ng serve`. The `"secure": false` of the documented example is left out: the target is http.
- 2026-11-29 decision, phase 3, how an HTTP response reaches the page: `ApiService.health()` returns the
  Observable of `HttpClient`, and the component subscribes and sets two signals, `health` and `healthFailed`.
  Rejected: `httpResource` (v21.angular.dev/guide/http/http-resource marks it experimental, and tells not to
  use it for a POST, which task 3 needs); `toSignal` (v21.angular.dev/ecosystem/rxjs-interop: an error of
  the Observable is thrown when the signal is read, so "no connection" would need RxJS operators). The same
  subscribe-and-set serves the action of task 3.
- 2026-11-29 phase 3, kept from the generated application: `provideRouter(routes)` with the empty
  `app.routes.ts`, and `<router-outlet />` under the page of the shell, so task 3 adds routes and replaces
  the page.
- 2026-11-29 seen on this machine, not in the repository: the Console Ninja extension of the editor
  (`~/.console-ninja/.bin` is on the `PATH`) patches files in `node_modules` (`vite/bin/vite.js`, two workers
  of `@angular/build`) and injects its script into the dev page on 4200. `client/dist` has no trace of it.
- 2026-11-29 phase 3, the Verify. `npm run build` is green (209 kB, `client/dist/client/browser/index.html`).
  With `npm run dev`, `curl localhost:4200/api/health` answers `{"status":"ok","llm":false}` through the
  proxy and `/api/nope` answers 404 `not_found`. The tester agent at 1280 and at 390: the heading and the
  line `אין מפתח API...`, `lang="he"` and `dir="rtl"`, the full stop on the correct side of `API`, no
  horizontal scroll (1280/1280 and 390/390), a margin of 16px at 390, no error and no warning in the
  console, one `GET /api/health` with 200. For task 3: with the empty routes `/exercise/equation-1` shows
  the page of the shell, the address becomes `/` and the console has `NG04002: Cannot match any routes`.
  Both ports were free after the stop.
