# The server: subjects, engine, LLM, guard, sessions and the action route notes
## State
Done: the five phases are committed, one commit each, and the plan is fully ticked. After the plan, by Kfir's
word, one addition: a failed LLM call writes one line with `console.error`. `npm run typecheck` and `npm test`
(266 tests, no network, no key) are green. `feat/server` is pushed and its pull request to `main` is number 3;
Kfir merges it.
## Next
1. Kfir reviews and merges the pull request of `feat/server`.
2. Task 4 (`la-delivery`) starts when this task and the client task are both on `main`.
3. Nothing else is open in this task.
## Blockers
(none)
## What task 1 left (read at the gate of phase 1)
- `shared/api.ts` is section 6 to the letter: the five fields of `PublicExercise`, the two shapes of
  `StudentAction`, `AssistantResponse`, the four statuses and null, the six error codes. It also has
  `HealthResponse` and `ErrorResponse`.
- `server/app.ts` exports `createApp({ llmAvailable })`: `express.json()`, the health route, `not_found` for any
  other `/api` path, the client build, the fallback `'/{*splat}'` with `root`, the error handler. Phase 5 changes
  what the function is given (the LLM or `null`) and keeps the rest.
- `server/config.ts` already exports `openAiApiKey` (null without a key), `openAiModel` (default `gpt-6-luna`),
  `port` and `llmTimeoutMs`. `.env.example` names no model. Phase 3 checks the default against the documentation.
- `tests/server/api.test.ts` exists with three tests (the health twice, `not_found`). Phase 5 extends it.
- The package is ESM (`"type": "module"`), imports carry no extension (`moduleResolution: bundler`), and
  `import.meta.dirname` is used for paths. `npm test` is `vitest run --dir tests/server`; there is no Vitest
  configuration file. The type check includes `server`, `shared` and `tests`.
- `git config`: the name, the email and `core.hooksPath` are set.
## For task 4
- The application: `createApp({ llm })` in `server/app.ts`, where `llm` is an `Llm` of `server/engine/llm.ts` or
  `null`. It makes its own sessions, so every call is a fresh application. `server/index.ts` is the only caller
  in the product: `createLlm({ apiKey, model, timeoutMs })` from the configuration, then `createApp`, then
  `listen`.
- A fake LLM is any object with `generateJson(messages, jsonSchema): Promise<unknown>`. It resolves to
  `{ message }` for feedback and for a hint, and to `{ criteriaMet: boolean[], message }` for an answer in English
  (five booleans) and in science (two). A rejected promise is a failed call.
- `tests/server/fakeLlm.ts` (`createFakeLlm()`: `queueMessage`, `queueJudgedAnswer`, `queueJson`,
  `queueFailure`, `callCount`, `textOfCall`, `textOfAllCalls`) is built on `vi.fn()` and runs under Vitest only.
  The server that Playwright starts needs a plain object of its own.
- What an E2E check can rely on without the LLM: in math a correct answer and a correct step get the fixed
  messages and make no call; `incorrect` and `unclear` get their fixed messages when the LLM fails; a message
  that reveals twice becomes the safe sentence. The five texts are `fixedMessages` in `server/engine/engine.ts`.
- A failed call to the LLM writes one line to the output of the server, `The LLM call failed: <class> <status>`,
  for example `AuthenticationError 401`, `RateLimitError 429`, or `APIConnectionTimeoutError, no http status`. A
  response that is not JSON is `SyntaxError, no http status`. JSON in the wrong shape is no error and writes
  nothing. A test that makes the LLM fail gets this line in its output unless it spies on `console.error`.
- The first real call to OpenAI is the live test: nothing in this task called the API. If it is refused for the
  schema, see the section on OpenAI above (`minItems` and `maxItems`); if it is slow, `reasoningEffort` in
  `llm.ts`.
## Last reviewed
(none)
## OpenAI choices
Read on 2026-11-29 through the context7 MCP server (library `/websites/developers_openai_api`, which serves
developers.openai.com) and in the installed package, `openai` 7.65.0, whose type files decide the signatures.

- The call: `client.responses.create({ model, input, ... })`, the Responses API. The README of the package calls
  it "the primary API for interacting with OpenAI models" and Chat Completions "the previous standard".
  Sources: `node_modules/openai/README.md` (Usage);
  https://developers.openai.com/api/docs/guides/migrate-to-responses
- The messages go in `input` as `{ role, content }` with the roles `system`, `user` and `assistant`
  (`EasyInputMessage` in `node_modules/openai/resources/responses/responses.d.ts`; the structured outputs guide
  uses `role: "system"` in `input`). The text comes back in `response.output_text`.
- JSON by a schema: `text: { format: { type: 'json_schema', name, strict: true, schema } }`
  (`ResponseFormatTextJSONSchemaConfig`). In strict mode every object lists all its fields in `required` and
  sets `additionalProperties: false`. For an array the guide lists `minItems` and `maxItems` as supported, so
  the judged answer is an array of booleans of a fixed length and not one named boolean per criterion. Code
  checks the length in any case. Source: https://developers.openai.com/api/docs/guides/structured-outputs
  For task 4: if the live call is refused for these two keywords, drop them from the schema in `prompt.ts`;
  nothing else changes.
- A refusal or a response cut short leaves `output_text` empty or not JSON: `JSON.parse` throws, and that is
  the one failure path of the engine.
- The model: `gpt-6-luna`, which `server/config.ts` already has as the default. The reasoning guide: "`gpt-6-luna`
  for the lowest cost and latency". It is in `ChatModel` of the installed `shared.d.ts`.
  Sources: https://developers.openai.com/api/docs/guides/reasoning ;
  https://developers.openai.com/api/docs/models/gpt-6-luna
- It reasons before it answers, and its default `reasoning.effort` is `medium` (the model page; it supports
  `none`, `low`, `medium`, `high`, `xhigh`, `max`). `llm.ts` passes `reasoning: { effort: 'low' }`: "lower
  effort is faster and uses fewer reasoning tokens", and one student action may wait for two calls of 20
  seconds. Whoever sets `OPENAI_MODEL` to another model needs one that accepts `low`: every GPT-6 model does.
  Source: https://developers.openai.com/api/docs/guides/deployment-checklist ;
  https://developers.openai.com/api/reference/resources/responses/methods/create
- `store: false`: "Responses are stored by default", and nothing here reads a stored response, so the text of
  a student is not kept at OpenAI for it. Source: the migrate-to-responses guide.
- `timeout` and `maxRetries` are options of `new OpenAI({ apiKey, timeout, maxRetries })`. The defaults are 10
  minutes and 2 retries, and a timeout is retried too. Here: `timeout` from `LLM_TIMEOUT_MS`, `maxRetries: 0`.
  A timeout throws `APIConnectionTimeoutError`, an http error a subclass of `APIError`. Source: the README
  (Retries, Timeouts, Handling errors).
- Not tried against the real API: this task makes no call. The first real call is the live test of task 4.
## Log
- 2026-11-29 created plan. Kfir decided: plan now with a gate on task 1; section 6 is read in `shared/api.ts`
  and not copied; the short Hebrew names and titles; a `correct` judged answer returns the message of the LLM;
  phase commits carry `server`, `tests/server` and `dev/active/la-server`.
- 2026-11-29 the context7 MCP server failed to connect at first ("Connection closed") and was reconnected by
  Kfir later in the planning session. If it is down in phase 3: the web and the type files of the installed
  `openai` package.
- 2026-11-29 Kfir changed the validator table of section 7 (an equation with no x; a sum that is not the
  solution is `unclear`) and allowed this one edit of ARCHITECTURE.md from the planning session. The table, the
  copy in the plan, the cases of phase 1 and the Decisions follow it. Both files are left uncommitted: Kfir
  commits them together with the four plans. Every other choice of the plan stands.
- 2026-11-29 open, for Kfir: section 6 ("the validator cannot read the text"), the fixed message of section 8
  for unclear and the label of the client still describe `unclear` only as text that cannot be read.
- 2026-11-29 closed by Kfir: the fixed message of section 8 for unclear was changed (a second allowed edit of
  ARCHITECTURE.md, also in the plan's copy, uncommitted); section 6 and the label of the client stay. And an
  equation with x that has no single solution (`x = x`) is `unclear`: one case in phase 1, an exception to
  the second row of the table, which was not edited. The plan is ready.
- 2026-11-29 for section 15, which is Kfir's to edit: the English guard cannot tell a quotation from a corrected
  copy that keeps long stretches of the student's words; the math guard does not catch a number written in words.
- 2026-11-29 the gate of phase 1 passed: task 1 is merged (`61e4626`, `main` at ec048d8), the five files exist,
  `npm run typecheck` and `npm test` (3 tests) are green. The contract matches section 6.
- 2026-11-29 phase 1. Choices inside the Decisions, none against them: a side that is `+x` is still x alone
  and `-x` is not (`-x = 5` is `partial` for `x + 7 = 2`, as the table of the plan says); `5.` and `.5` are not
  numbers of the small language and are `unclear`; an exercise whose own equation cannot be read or has no
  single solution throws, because that is a mistake in the subject and not an answer. The math
  `revealsSolution` takes the exercise and the message only: it does not need the student's answers. The
  English guard also takes the typographic apostrophe `’` inside a word, since a model writes it; a stretch
  is quoted when it is part of any run of three or more words that stand in a row in one answer.
- 2026-11-29 phase 2. A `Session` is a small class: its history, help level and solved mark are read through
  getters and change only in `recordHelpClick` and `recordAnswer`, so the engine cannot write the number. The
  engine asks `helpLevelAfterHelpClick()` for the level of the hint and records the click only when the LLM
  answered. `recordAnswer` is told `madeProgress` by the engine; an answer that the LLM judged keeps its
  `criteriaMet` in the history, which is how the next answer is compared with it. The key of a session is
  `JSON.stringify([sessionId, exerciseId])`. `createSessions()` returns `{ sessionOf(sessionId, exerciseId) }`.
- 2026-11-29 phase 3. context7 connected and served developers.openai.com; the choices are in the section on
  OpenAI above. `server/config.ts` needed no change: task 1 wrote it with `gpt-6-luna`, which is the model the
  documentation names for the lowest cost and latency. `createLlm({ apiKey, model, timeoutMs })` takes its
  values as arguments and reads no environment variable.
- 2026-11-29 phase 3, the prompt. The markers are `<student_text>` and `</student_text>`; a marker typed by a
  student is removed, in any case of letters, until none is left. The history goes in as one message per item:
  an answer and a help click as `user`, an assistant message as `assistant`. The situation is the last `user`
  message. The added line of the second call is one more `system` message at the end. A hint in a subject with
  criteria also gets the criteria, marked "for you only": without them the hint and the judging would not
  agree on what a full answer needs. In the judging request too the LLM is told never to quote the criteria:
  in science they are the explanation itself, and science has no guard.
- 2026-11-29 for Kfir, not done: a failed LLM call is logged nowhere, because an error of the API can carry part
  of the key in its text. With a wrong key the health says `llm: true` and every action that needs the LLM
  answers 503 in silence. A line with the name and the http status of the error only would be safe.
- 2026-11-29 a slip of this session: the commit of phase 3 (815e6d5) carries a `notes.md` that lost the sections
  from Blockers to Last reviewed, because a script that replaced the section on OpenAI matched the name of
  that section inside the Next list. Restored from 3ebd20e in a commit of its own; nothing else was touched.
- 2026-11-29 phase 4. `handleAction({ subject, exercise, sessions, llm, action })` resolves to
  `{ kind: 'response', assistantResponse }` or `{ kind: 'refusal', reason }`, where the reason is
  `exercise_solved` or `assistant_unavailable`. An exercise with neither a validator nor a criterion throws: with
  no criterion every answer would be correct. `subjects/index.ts` already refuses such an exercise at load, so
  this is the second line. The fixed messages were compared with section 8 by a script: the five are equal.
- 2026-11-29 phase 4, known and left: two actions of one session that run at the same time (a double click
  while the LLM is thinking) both read the session before either records. Two help clicks then ask for the
  same level and the level still rises twice. The client is expected to wait for the response.
- 2026-11-29 phase 5. `createApp({ llm })` replaced `createApp({ llmAvailable })`; the health reads
  `llm !== null`. A body that is not JSON or is too large is answered by a small error handler that stands
  right after `express.json()`, so only that parser can reach it; the last error handler stays as task 1 wrote
  it and still answers 500 for everything else. The limits 64 and 1000 are constants in `app.ts`. A session id
  is not trimmed; an answer is. The test of `server_error` makes the engine throw by a spy on
  `mathSubject.checkAnswer`, restored after the test.
- 2026-11-29 the last pass: `openai` is imported in `llm.ts` only; `console.log` is in `index.ts` only; no `any`
  and no cast with `as`; `process.env` is read in `config.ts` only. The server was also started once from
  `server/index.ts` on port 3987 (not 3000), without a key and with a placeholder key: the health, the list of
  exercises, a step, a solved exercise, 409, 400 and 503 answered as the tests say. No call to OpenAI was made.
- 2026-11-29 after the plan, asked for by Kfir: a failed LLM call is logged. `askLlm` in `engine.ts` writes one
  line with `console.error`: the class name of the error and its http status, never its message and never the
  error itself. It is in the engine and not in `llm.ts` because the catch of the engine is the one place where
  a call fails, and the fake LLM of the tests can reach it. The class name is `constructor.name`: the errors of
  the `openai` package all have the `name` "Error" (read from the installed 7.65.0 by a script, no call made).
  What is thrown and is no `Error` is named by its type only. The tests throw an error whose message and
  headers hold a made-up key, and check that no four characters of it reach the line. This is the second use of
  `console.error` in the server, next to the error handler of `app.ts`. It closes the open point of phase 3.
