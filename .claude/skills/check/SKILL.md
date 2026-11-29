---
name: check
description: Run this repo's Verify commands (type check, unit tests, client build, print guard, harness) for the areas touched in the working tree (server, client, shared, tests), or for everything with `all`. Use before a commit, at the end of a phase, or when asked to verify the work. This is the repo-specific runner, not the bundled /verify.
argument-hint: "[all] [e2e] [live] [path ...]"
allowed-tools: Bash(bash .claude/hooks/lib/pkgmap.sh *), Bash(bash *print-guard.sh *), Bash(npm run typecheck*), Bash(npm test*), Bash(npm run build*), Bash(npm run check*), Bash(npm run e2e*), Bash(npm run test:live*), Bash(node --test *)
---

Changed files in the working tree:

!`git status --porcelain 2>/dev/null | awk '{print $NF}' | head -200 || true`

Arguments: $ARGUMENTS

## Steps

1. Scope. `all` → everything. Explicit paths → those. Otherwise the changed files above; while the server task and
   the client task run in the same folder, pass only the paths your task owns, because the list above also holds
   the other session's files.
2. `e2e` and `live` only when the user asked for them in this turn. Say first what they cost: `e2e` takes
   minutes and needs ports 3000 and 4200 free; `live` calls the real model, needs the key in `.env` and costs money.
3. Get the command list, one check per line (`label`, `cwd`, `command`):
   `bash .claude/hooks/lib/pkgmap.sh [--all] [--e2e] [--live] <paths...>`
4. Run the checks one at a time from their `cwd`, in the order given.
5. Report failures only: the label, then the error lines with `file:line`. All green → one line,
   `check: <n> checks green`. Name every `skip` line with its reason; a skip is not a failure.
6. Fix what you broke, then re-run only the failed labels. A failure in a path your task does not own: stop and
   tell Kfir.

## The map (what pkgmap emits)

| Area (touched) | Checks |
|---|---|
| server (`server/`), shared (`shared/`), `tests/server/` | `typecheck`: `npm run typecheck` · `test`: `npm test` |
| tests (`tests/e2e/`, `tests/live/`) | `typecheck`: `npm run typecheck` |
| client (`client/`) | `build`: `npm run build` |
| the server side and the client together, a root file, or `all` | `check`: `npm run check` |
| `e2e` | adds `e2e`: `npm run e2e` |
| `live` | adds `live`: `npm run test:live`, or a skip line when `.env` has no key |
| a `.ts` file under `server/` or `client/src/` | `print-guard` on those files (everything with `all`) |
| `.claude/hooks/` | `hooks`: `node --test .claude/hooks/tests/*.test.mjs` |

A check whose script `package.json` does not have yet, or that has no `package.json` or no `node_modules` to run
in, is one `skip` line that says why.

The Stop hook runs the same map, without `e2e` and `live`, on the files you edited this session, so a green
`/check` means a silent stop. A change on a screen is also looked at in a browser at 1280 and at 390 wide: hand
the flow to the tester agent.
