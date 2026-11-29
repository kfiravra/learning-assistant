---
name: tdd
description: Test-driven development for this repo. Use when the user wants to build a feature or fix a bug test-first, mentions red-green-refactor, or asks for integration tests. The validator and the guards are always written this way.
---

Adapted from mattpocock/skills `tdd` (MIT, a496f55).

## Seams first

A seam is the public boundary you test at. Before writing any test, list the seams under test with one line each
on what it catches and what it misses, and confirm them with the user. In this repo the usual seams are:

- the validator as a function (an exercise and an answer → a status): the table of ARCHITECTURE.md section 7;
- a guard as a function (an exercise, an LLM message, the student's answers → true or false): section 10;
- the sessions (the help level and the history of one student in one exercise): section 11;
- the engine through `handleAction` with a fake LLM object: which calls are made, what text reaches the LLM,
  what comes back when the LLM reveals, fails or returns JSON in the wrong shape;
- the API through supertest on the application: the three routes and every error code of section 6;
- a Playwright flow on the screen, with the server started by the test code and a fake LLM.

## The loop

- Red before green: one failing test, then only enough code to pass it.
- One vertical slice per cycle (one seam, one test, one implementation), each a tracer bullet that reacts to what the
  last cycle taught you. Never all tests first.
- Refactoring is not part of the loop; it belongs to `/phase-review`.
- Run `npm test` for the server side (or `/check` with the paths of the slice); the type check is a separate
  command, because Vitest does not check types.

## While a test is deliberately red

`touch .claude/state/red` so the Stop hook reports the failing test instead of blocking on it, and
`rm -f .claude/state/red` as soon as the slice is green. Do not leave the marker behind.

## What a good test is

It verifies behaviour through the public interface, reads like a specification ("a correct step makes no LLM
call"), and survives refactors. Expected values come from an independent source (a row of the tables in sections
7 and 14, a fixed message of section 8, an error code of section 6), never recomputed the way the code computes
them.

Anti-patterns to refuse: a fake path in product code (the fake LLM is an object in the test, passed in); mocking
the validator, the guard or the session in an engine test; asserting on the wording of a real model; testing a
private function; a live test changed to fit what the model said (fix the prompt or the criteria). Mock only what
is outside the system: the LLM.
