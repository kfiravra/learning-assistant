---
paths:
  - "server/**"
  - "tests/server/**"
  - "tests/live/**"
---

# Server conventions: Express 5, the engine, the LLM, Vitest (judgment calls only)

Already enforced by tooling, so do not restate them in reviews: `npm run typecheck`, `npm test`, and `console.log`
outside `server/index.ts` through the print guard.

- Express 5: a wildcard in a route path needs a name, so `'*'` and `'/*'` are rejected. The fallback that serves
  the client is `'/{*splat}'`, which also matches `/`; `'/*splat'` does not match the root. `res.sendFile` gets
  the full path of `index.html`, or its name with the `root` option.
- A handler may be `async`: a rejected promise reaches the error handler as if `next(err)` was called, so no
  `try`/`catch` only to pass an error on. The error handler has four parameters and is registered last. It answers
  `{ "error": "<code>" }` with a code of ARCHITECTURE.md section 6 and logs with `console.error`: never the text
  of an exception and never a stack to the browser.
- `req.body` is `undefined` when nothing parsed it. Read it as `unknown` and validate before use; what fails is
  `bad_request`.
- Order in `app.ts`: `express.json()`, the `/api` routes, `not_found` for any other `/api` path, the client
  build, the fallback, the error handler. An `/api` path never gets `index.html`.
- `app.ts` builds the application from what it is given (the LLM, or `null` without a key); only `index.ts` reads
  the configuration and listens. The tests pass a fake LLM into the same function: there is no fake path.
- The engine reads a subject only through the fields of `Subject` (section 7): with `checkAnswer` code decides the
  status, without it the LLM judges the criteria and code turns the judgement into a status. Never an `if` on a
  subject id or an exercise id.
- The validator and the guards are pure and written test-first: the failing test of a table row, then the code.
  The solution of a math exercise is computed when it is needed; it is not stored, logged or put in a prompt.
- The help level changes in `session.ts` only: one up on a help click, up to 3, back to 0 on progress.
- Every LLM message for an unsolved exercise passes `revealsSolution` when the subject has one: ask once more
  with one added line, then the fixed safe sentence. A student's text enters a prompt between the markers only.
- The fixed Hebrew messages live in one place in the engine. `guidelines.md` is read by a path that starts at the
  file of the subject, not at the working directory.
- `llm.ts` is the only file that imports `openai`; everything else sees the interface: messages and a JSON schema
  in, parsed JSON out, `null` when there is no key. Read the current OpenAI documentation before writing or
  changing it, and write the choices into the `notes.md` of the task (section 9). Not from memory.
- By default the SDK waits up to 10 minutes for a response and retries some failures by itself (a request
  timeout, twice). Pass `timeout` from `LLM_TIMEOUT_MS` and set `maxRetries` on purpose, so the longest wait of
  one student action is a decision and not a default.
- The JSON of the model is `unknown` until its shape is checked. A failed call (no key, a timeout, an API error
  such as `OpenAI.APIError`, a wrong shape) ends as the fixed message when code already decided the status, and as
  `assistant_unavailable` otherwise.
- Tests: Vitest has no globals by default (`import { describe, expect, test, vi } from 'vitest'`). The fake LLM
  is an object that implements the interface, built on `vi.fn()`, so a test can assert that no call was made or
  what text reached it. API tests give the application itself to supertest (`request(app).post(path).send(body)`);
  no test calls `listen`.
- Test what the real model cannot be made to do on demand: a message that reveals twice in a row, a failed call,
  JSON in the wrong shape.
- A live test asserts what must hold whatever words the model chooses (section 14). Without the key the suite is
  skipped with one clear line (`describe.skipIf`). When a scenario fails because of what the model said, fix the
  prompt or the criteria, not the test. Never print the key.
