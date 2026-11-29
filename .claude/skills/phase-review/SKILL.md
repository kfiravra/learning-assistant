---
name: phase-review
description: Code review of a finished phase or task by area (server, client, shared, tests) with read-only reviewer agents on two axes, standards and plan, followed by one commit per fix.
argument-hint: "[server|client|shared|tests ...] [--since ref]"
disable-model-invocation: true
---

Adapted from mattpocock/skills `code-review` (MIT, a496f55). Arguments: $ARGUMENTS

## 1. Pin the diff

- `--since <ref>` given → `git diff <ref>...HEAD` plus the working tree.
- Otherwise, if the tree is dirty → working tree vs `HEAD` (`git diff HEAD`); if clean →
  `git diff HEAD~1..HEAD`.
- Confirm the ref resolves and the diff is non-empty before spawning anything. Record the commit
  list with `git log --oneline`.

## 2. Areas

Group the changed files into the four areas: `server` (`server/`), `client` (`client/`), `shared` (`shared/`
and the root files: the contract of task 1), `tests` (`tests/`). Review only the areas present, or the ones
named in the arguments. A change under `docs/`, `dev/` or `.claude/` is listed in the summary and not reviewed.

## 3. Sources for each reviewer

- Standards: [.claude/standards/CODING-STANDARDS.md](../../standards/CODING-STANDARDS.md) and the rules of the area in
  `.claude/rules/`: [typescript.md](../../rules/typescript.md) for every area, [server.md](../../rules/server.md)
  for server and tests, [angular.md](../../rules/angular.md) for client.
- The sections of [ARCHITECTURE.md](../../../ARCHITECTURE.md) that the area implements: server 6 to 11 and 14,
  client 6 and 12, shared 5, 6 and 13, tests 14. Name the sections in the brief; the reviewer reads them, not
  the whole file.
- Plan: `dev/active/<task>/plan.md` when the diff belongs to a task (Goal, Decisions, the phases under review).
- Paste the smell baseline into the brief; the agent has no other access to it: mysterious name,
  duplicated code, feature envy, data clumps, primitive obsession, repeated switches, shotgun
  surgery, divergent change, speculative generality, message chains, middle man, refused bequest.
  Baseline smells are judgment calls; a documented repo standard overrides them; skip anything
  tooling already enforces.

## 4. Spawn reviewers

One `reviewer` agent per area (subagent type `reviewer`), all in one message so they
run concurrently, at most four at once (one per area). Each brief contains: the diff command, the commit list,
the standards sources, the architecture sections, the plan excerpt, and the two-axis instruction:

- **Standards**: every place the diff breaks a documented standard (cite file and rule) and any
  baseline smell (name it, quote the hunk). Hard violations vs judgment calls, labelled.
- **Plan**: requirements that are missing or partial, behaviour nobody asked for, requirements
  that look implemented but wrong. Quote the plan line.
- Findings as `path:line`, severity (critical / warning / info), under 400 words.

## 5. Aggregate and act

Present `## Standards` and `## Plan` per area, verbatim or lightly cleaned, never reranked across
axes. End with totals per axis and the worst item in each. Then fix the critical and warning findings in the
paths the session owns, one commit per fix (`fix(<scope>): ...`, with `-- <paths>`), each on a green `/check`. A
finding in a path the session does not own goes to Kfir, not into a fix. Record `Last reviewed: <sha>` in
`notes.md`. Do not re-run the review on the fix commits.
