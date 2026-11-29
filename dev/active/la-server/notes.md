# The server: subjects, engine, LLM, guard, sessions and the action route notes
## State
Phases 1 and 2 are done and committed (the validator, the two guards, the sessions; 148 tests). Phase 3 is next.
## Next
1. Read the current OpenAI documentation (context7, else the web and the installed type files) and write the
   choices under `## OpenAI choices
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
