# Coding standards (read by reviewers, not loaded every session)

`/phase-review` hands this file to the reviewer. It holds the judgment calls a tool cannot make. Anything a tool
already enforces is listed first so reviewers skip it.

## Enforced by tooling, skip in review

- Types: `npm run typecheck` for the server, `shared/` and the tests; the Angular compiler in `npm run build` for
  the client and its templates.
- Debug output: `.claude/hooks/print-guard.sh` (Stop hook, `/check`, git pre-commit) flags `console.log` under
  `server/` and `client/src/`, except `server/index.ts`.
- Git: the PreToolUse hook and the `ask` rules enforce the working-tree policy.
- The conventions of the stack live in [typescript](../rules/typescript.md), [server](../rules/server.md) and
  [angular](../rules/angular.md); reviewers read the ones matching the diff.

## The idea of the project (graded first)

- Code decides what code can decide for certain. A check that code can make (a status in math, a length limit,
  the help level, whether a message reveals the solution) is never left to a prompt, and never moved into one.
- The engine knows no subject: no code path keyed on a subject id or an exercise id. A new subject is a new
  folder and one line in the list of subjects; a diff that adds a subject and touches the engine is a finding.
- `shared/` holds types only. The criteria, the guidelines, the equation and the key never reach the browser.
- The solution of a math exercise is never stored and never sent to the LLM; the validator computes it. The LLM
  is told the status and words the feedback.
- The help level and the history are decided by the server from the session. Nothing in a request can set them.
- The LLM is reached only through the interface of `server/engine/llm.ts`, and the product code has no fake path:
  the fake LLM is an object the tests pass in.

## Size and structure

- Files stay under about 500 lines, functions under about 50 with few mutable locals. Beyond that, split by
  responsibility; a function with three or more phases becomes a pipeline of named steps with explicit inputs and
  outputs.
- One reason to change per module: `app.ts` handles HTTP, the engine handles one student action, a subject folder
  holds content, `session.ts` holds state; a component renders, `ApiService` talks to the server.
- Duplicate once is fine; the third copy gets extracted. The wrong abstraction costs more than duplication.
- No dead code lands: unused imports, commented-out blocks, TODOs without a tracking reference, debug
  output.
- Names say what a thing is in the words of the product: subject, exercise, answer, status, help level, session,
  student action, assistant response. camelCase for values, PascalCase for types. No abstract names.
- Comments explain why, not what. If a comment explains what the code does, extract a named function instead.
- Nothing the plan does not name: no extra file, dependency or feature (ARCHITECTURE.md, "Out of scope").

## Errors

- Validate at the boundary (the request in `app.ts`, the JSON of the LLM in `llm.ts`), then trust the value inside.
- An error reaches the browser as `{ "error": "<code>" }` with a code of ARCHITECTURE.md section 6; never a stack,
  the text of an exception or anything the model said about an error.
- No empty catch blocks. A failing LLM ends as the fixed message when code already decided the status, and as
  `assistant_unavailable` otherwise.
- Every sentence a student can see is Hebrew and comes from one place: the fixed messages in the engine, the
  templates in the client.

## Tests

- New behaviour ships with tests; a bug fix ships with a regression test that fails before the fix. The validator
  and the guards are written test-first.
- Test behaviour through public interfaces, not implementation. Names say what happens and when.
- Expected values come from an independent source (the tables of ARCHITECTURE.md sections 6, 7 and 14, the fixed
  messages of section 8), never recomputed the way the code computes them.
- Mock only the LLM. `npm test` and `npm run e2e` use no network and no key; a live test checks what must hold
  whatever words the model chooses, and is never bent to fit what the model said.

## Security

- The key lives in `.env`, is read in `server/config.ts` only, and is never logged, printed, sent or committed.
- A student's text goes into a prompt between markers and is content, never an instruction; it is limited in
  length before it gets there.
- Every LLM message for an unsolved exercise passes the guard of its subject before it is sent.
- Nothing from one session reaches another session or its prompt.

## Git

- One commit per finished phase of a task plan, on a green Verify; a fix to an earlier phase gets a commit of its
  own, `fix(<scope>): ...`. Commit messages are `type(scope): description`, in English, with no attribution
  trailers (a setting disables them).
- A commit holds only the paths of its task. No push and no rewriting of history without Kfir's word.
