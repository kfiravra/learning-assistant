---
name: task-plan
description: Plan one task of ARCHITECTURE.md section 16 through a grilling interview, then write dev/active/<slug>/plan.md and notes.md with the architecture sections the task names copied word for word.
argument-hint: "[task-name] [one-line description]"
disable-model-invocation: true
---

Adapted from mattpocock/skills `grilling` (MIT, a496f55). Task: $ARGUMENTS

## 1. Name it

The first word of the arguments is the task slug (kebab-case). If `dev/active/<slug>/` already
exists, stop and tell the user to run `/resume <slug>` instead.

## 2. Orient (facts are your job, never the user's)

- Read [ARCHITECTURE.md](../../../ARCHITECTURE.md) section 16 first: its table gives the task's row (what it owns,
  which sections it copies, how it verifies) and the rules for the tasks that run at the same time. Then read
  those sections, the sections the user named, and the task's step in `dev/briefs/kickoff.md` when that file
  exists. Where the architecture already decides a question, cite the section instead of asking it.
- Read the rules of the area with the Read tool, so their conventions are in context before a file is touched:
  `.claude/rules/typescript.md` always, `.claude/rules/server.md` for the areas server and tests,
  `.claude/rules/angular.md` for the area client. The area shared (`shared/` and the root files) has
  typescript.md only.
- For anything else you need to know (current code paths, existing helpers, test layout), dispatch
  up to three Explore agents. Do not block the interview on them: ask the
  questions that do not depend on their findings now.

## 3. Grill

Map the work as a design tree: every decision branches into the decisions that hang off it. Work
in rounds over the frontier (decisions whose prerequisites are settled). Each round:

- Ask through `AskUserQuestion`, at most four questions per round, every question with a
  recommended option listed first and marked "(Recommended)" and worded so "yes" accepts it.
- Decisions are the user's; facts you could look up are yours. Recompute the frontier after each
  round. Stop when the frontier is empty or the user says "enough".

Typical frontier: scope and non-goals, user-visible behaviour, the order of the phases, verification, what "done"
means. A question the architecture answers is not on the frontier, and a change to the contract, to a root file
or to a dependency is not a decision of the plan: it is a question for Kfir before the plan is written.

## 4. Write the two files

`dev/active/<slug>/plan.md`:

```
# <Task title>
Created: YYYY-MM-DD · Task <n> of ARCHITECTURE.md section 16
Owns: <the paths of the task's row; the task edits and commits nothing else>
Verify: <the commands of the task's row>

## Goal
One paragraph: what changes for whom, and why now.

## Decisions
- <decision>: <choice> (why; alternatives rejected)

## Phases
### Phase 1: <name>
- [ ] step
- [ ] step
Verify: <exact commands or `/check <paths>`>
Commit: `type(scope): ...` when green, with `-- <the task's paths>`

### Phase 2: ...

## Risks
- <risk>: <mitigation or rollback>

## Out of scope
- ...

## Architecture (copied from ARCHITECTURE.md)
<every section the task's row names, and every section the user named: heading, text, tables and lists>
```

The last part is a copy, not a summary: each section whole and word for word, with its own heading and number,
in the order of ARCHITECTURE.md, and nothing reworded, shortened or merged. Copy it with a command, not by
retyping (section 6: `awk -v n=6 '/^## [0-9]+\. /{f = ($2 == n".")} f' ARCHITECTURE.md >> dev/active/<slug>/plan.md`),
then read the result once against the source. The session that runs the task reads this copy instead of the
whole architecture. If a copied section and ARCHITECTURE.md ever disagree, the architecture wins: stop and ask.

`dev/active/<slug>/notes.md`:

```
# <Task title> notes
## State
Phase 1 not started.
## Next
1. <first concrete action>
## Blockers
(none)
## Last reviewed
(none)
## Log
- YYYY-MM-DD created plan
```

The task plans are part of the submission: git tracks `dev/`, and a task's folder rides in that task's own
commits, never in another task's. Keep research, screenshots and tool output in subfolders (`research/`,
`screenshots/`) so `/resume` can skip them.

## 5. Finish

Print the phase list and the first command to run. Remind: each phase ends with its Verify commands (`/check`),
then one commit of the task's own paths; decisions and deviations go into `notes.md` as they happen; `/handoff`
before clearing the session.
