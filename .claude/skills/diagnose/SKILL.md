---
name: diagnose
description: Diagnosis loop for hard bugs and performance regressions. Use when the user says "diagnose" or "debug this", or reports something broken, throwing, failing, flaky or slow. Builds a red feedback loop before any theory.
---

Adapted from mattpocock/skills `diagnosing-bugs` (MIT, a496f55), plus the 3-fix rule.

## 0. Check what is already known

The auto-memory index, the Gotchas of `.claude/CLAUDE.md` and the matching file of `.claude/rules/` first: in this
stack many bugs that look new are not. The server refuses to start on a route path (a wildcard without a name in
Express 5); `index.html` comes back for an `/api` path, or a refresh on `/exercise/:id` is a 404 (the order of
the routes and the fallback); every action answers `assistant_unavailable` (no key in `.env`, or the timeout);
the screen does not change after a response (the value is not a signal); the page calls `/api` and gets the
Angular dev server (the proxy, or a server that is not running on 3000); a port is still held by an earlier run
(3000 or 4200); a type error that no test caught (neither `tsx` nor Vitest checks types). Redact the key in
everything you show.

## 1. Build a feedback loop (this is the skill)

A tight pass/fail signal that goes red on this bug. Spend disproportionate effort here. In order of preference: a
failing test at the nearest seam (the validator, a guard, the session, the engine with a fake LLM, the API through
supertest); a curl against the running server (`GET /api/health`, `GET /api/exercises`,
`POST /api/exercises/:id/actions` with a fixed `sessionId`); a Playwright script on the running page; replaying
a captured student action; a bisection harness (`git bisect run`) when the bug appeared between two known states.
A bug that needs the real model is reproduced with the fake LLM returning the message that was seen, not by
calling the model again.

For non-deterministic bugs raise the reproduction rate (loop 100 times, narrow timing) until it is debuggable.
Tighten the loop: faster, sharper assertion, deterministic (a fixed session id, a fake LLM, no network).

Done when you can name one command you have already run, that drives the real code path, asserts the user's exact
symptom, and finishes in seconds. No red-capable command, no Phase 2. If you genuinely cannot build one, say so,
list what you tried, and ask for an artifact (the request and the response, the feed as the student saw it, a
screenshot at the width it broke).

## 2. Reproduce and minimise

Confirm the loop shows the user's failure, not a neighbour. Then cut inputs, callers, config and steps one at a
time, re-running after each cut, until every remaining element is load-bearing.

## 3. Hypothesise

Write three to five ranked, falsifiable hypotheses: "if X is the cause, then changing Y makes the bug disappear".
Show the list to the user before testing; they often re-rank it instantly. Do not block on the answer.

## 4. Instrument

One variable at a time, each probe tied to a prediction. Prefer a debugger or REPL; otherwise targeted logs tagged
`[DEBUG-xxxx]` so cleanup is one grep (the print guard flags a stray `console.log` anyway). For a slow action,
measure first where the time goes: the LLM call against `LLM_TIMEOUT_MS`, then everything else.

## 5. Fix with a regression test

Write the regression test before the fix if a correct seam exists (one that exercises the real bug pattern); if
the only seam is too shallow, say so, that is a finding. Watch it fail, apply the fix, watch it pass, re-run the
original loop. The 3-fix rule: after three failed fixes, stop, write down what each attempt ruled out, and go back
to Phase 3. A fix in a path the task does not own is not applied: stop and tell Kfir.

## 6. Clean up

Original repro no longer reproduces; regression test passes or its absence is documented; every `[DEBUG-` tag
removed; throwaway harnesses deleted; the confirmed hypothesis stated in the commit message; a new gotcha
recorded in the `notes.md` of the task, and in the matching file of `.claude/rules/` when it will bite again.
