# The server: subjects, engine, LLM, guard, sessions and the action route notes
## State
Phases 1 and 2 are done and committed (the validator, the two guards, the sessions; 148 tests). Phase 3 is next.
## Next
1. Read the current OpenAI documentation (context7, else the web and the installed type files) and write the
   choices under `## OpenAI choices`. Nothing of `llm.ts` from memory.
2. `llm.ts`, the tutor rules, the guidelines, the three subjects, `subjects/index.ts`, the content tests.
3. `prompt.ts`, then Verify and the commit of phase 3.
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
## Last reviewed
(none)
## OpenAI choices
(phase 3: the call, the way to request JSON by a schema, the default model, `timeout` and `maxRetries`, each
with its source and the date it was read)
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
