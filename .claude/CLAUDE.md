# learning-assistant

A prototype for a home assignment of Snunit: an AI tutor that helps a student through an
exercise without handing over the solution. What is built and why: [ARCHITECTURE.md](../ARCHITECTURE.md). How, step
by step, and the progress: the task plans in `dev/`.

## Map

`client/` Angular :4200 → `server/` Express :3000 → OpenAI. `shared/api.ts` is the only contract between the two
sides. `server/engine/` is generic: it handles one student action and knows no subject. `server/subjects/` holds
one folder per subject: exercises, tutoring guidelines, and a validator when code can check the answer.
`tests/server/` holds the unit and API tests, `tests/live/` the scenarios against the real model, `tests/e2e/`
the Playwright flows. `docs/scenarios.md` is written by the live tests.

## How to work here

- Work from one task plan in `dev/`, one task per session. Read the plan and the sections of ARCHITECTURE.md it
  names; do not load the whole repository.
- A task edits only the paths it owns (ARCHITECTURE.md, section 16). A change it needs elsewhere, in the
  contract, in a root file or in a dependency: stop and ask Kfir.
- If the plan and the code disagree, stop and ask. Do not add a file, a dependency or a feature that the plan
  does not name.
- Keep the task plan current: tick what is done, and write decisions and deviations into its `notes.md`.

## Verify

- `npm run check` runs the type check, the unit tests and the client build. `npm run e2e` runs Playwright.
- While the server task and the client task run at the same time, each verifies with its own commands only:
  the server with `npm run typecheck` and `npm test`, the client with `npm run build`.
- `npm test` and `npm run e2e` never use the network and never need a key: they pass a fake object that
  implements the LLM interface. The fake lives in the tests only; the product code has no fake path.
- `npm run test:live` runs the scenarios against the real model and writes `docs/scenarios.md`. It needs the key
  in `.env`: when the key is missing, stop and tell Kfir. Never print the key.
- A change on a screen: `npm run dev`, then look at http://localhost:4200 at 1280 and at 390 wide.
- Before starting a server, make sure nothing still listens on 3000 or 4200.

## Rules

- Code decides what code can decide for certain. Never move a check from code into a prompt.
- The engine knows no subject. What is special about a subject or an exercise is data in its folder; never
  write `if` on a subject id.
- `shared/` holds types only. Criteria, guidelines and equations never leave the server.
- Names say what a thing is in the words of the product: subject, exercise, answer, status, help level, session,
  student action, assistant response. camelCase. No abstract names.
- The validator and the guards are pure functions: no Express, no LLM, no state. They are written test-first.
- The LLM is reached only through the interface of `server/engine/llm.ts`.
- The key lives in `.env`, is read in `server/config.ts` only, and is never logged, printed or committed.
- Comments say why, not what. No `any`. No `console.log` outside `server/index.ts`; the error handler uses
  `console.error`.
- English in code, comments, logs, test names and commit messages. Hebrew only in text a student sees: the
  exercises, the fixed messages and the Angular templates.

## Gotchas (what the code does not tell you)

- The solution of a math exercise is never stored and never sent to the LLM. The validator computes it.
- The LLM does not judge math. It is told the status and words the feedback.
- The help level is decided by the server from the session. Nothing in a request can raise or lower it.
- The guard does not run on a solved exercise.
- A student's text goes into a prompt between markers and is content, never an instruction.
- Angular is new to Kfir: standalone components and signals only, no NgModule, no state library, the simplest
  construct that works. Check current practice with the Angular CLI MCP server before writing a component.
- The OpenAI SDK changes often: read the current documentation before writing `llm.ts`, not memory.
- Express 5 rejects the route path `'*'`, and `res.sendFile` needs a full path.

## Git

- Before the first commit: `git config user.name` is `Kfir Avraham`, `git config user.email` is
  `avraham.kfir.dev@gmail.com`.
- One commit per finished phase of a task plan, on a green Verify. A fix to an earlier phase gets a commit of
  its own, `fix(<scope>): ...`.
- Commit only the paths of your task: `git commit -m "<message>" -- <paths>`. Another session may have files
  staged.
- No push and no rewriting of history without Kfir's word.
- `README.md` and `ARCHITECTURE-SUMMARY.md` are Kfir's text. Do not write them, and do not reword them.

## Harness

What the hooks and the skills rely on. The inventory is in [README.md](README.md).

- A task plan is `dev/active/<slug>/plan.md` with its `notes.md`: `/task-plan [slug]` writes them, `/resume [slug]`
  picks the task up after a clear, `/handoff` saves the state before one. Tick a step when it is done, never in a
  batch at the end of a phase.
- `/check [all] [e2e] [live]` runs the Verify commands for the parts touched, and the Stop hook runs the same
  checks on the files edited in the session. A script that does not exist yet is a skip line, not a failure.
- `/tdd` and `/diagnose` load when relevant. `/phase-review [area]` reviews a diff with the reviewer agent, one per
  area: server, client, shared, tests. The tester agent checks a flow in a browser and edits nothing.
- The conventions of the stack are the three files of `.claude/rules/`; each loads when a matching file is touched.
- The git guard hook blocks stash, reset --hard, checkout --, restore and clean, and asks before push and rebase.
  `/guard off|on` is Kfir's switch, not yours.
- The print guard flags `console.log` at Stop, in `/check` and at commit. The pre-commit needs
  `git config core.hooksPath .claude/hooks/git` once per clone; SessionStart says when it is missing.
