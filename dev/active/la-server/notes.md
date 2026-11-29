# The server: subjects, engine, LLM, guard, sessions and the action route notes
## State
Phase 1 not started. The plan is written; no code yet. Waiting for task 1 (contract) to be committed.
## Next
1. Gate of phase 1: task 1 is committed (`package.json`, `shared/api.ts`, the `server/` shell); if not, stop and tell Kfir.
2. Read `shared/api.ts` against ARCHITECTURE.md section 6, then the shell of `server/` and where Vitest looks for tests; write the findings here.
3. `server/subjects/subject.ts`, then the first failing row of `tests/server/validator.test.ts`.
## Blockers
- Task 1 has not landed: on 2026-11-29 13:20 the folder had no `package.json`, no `shared/api.ts` and no
  `server/` (`main` at 368840d). Nothing of this task can run before it does.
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
