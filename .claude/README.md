# `.claude/`: the Claude Code harness of this repository

Adapted on 2026-11-29 from the harness of an earlier project by the same developer. The dated incident names in the
hook tests (2026-05-28 stash, 2026-11-01 bypass-mode edits, ...) come from there and record why each rule exists.
ARCHITECTURE.md section 5 lists the harness and section 16 the four tasks it serves; it is part of the submission.

Design in one line: instructions carry only what the code cannot tell you; every rule that cannot bend is a hook, an
`ask`/`deny` rule or a setting; the conventions of the stack load on their own by path; verification is silent on
success and loud on failure; no dependencies beyond bash, jq, git and node.

## Inventory

| Path | Purpose | Loaded when |
|---|---|---|
| `CLAUDE.md` | map, how to work, verify, rules, gotchas, git, harness (at most 100 lines) | every session, as [.claude/CLAUDE.md](CLAUDE.md) |
| `settings.json` | hooks, `deny`/`ask` rules, `attribution: false` | every session |
| `rules/typescript.md`, `server.md`, `angular.md` | the conventions of the stack, path-scoped: `**/*.ts`; `server/**`, `tests/server/**`, `tests/live/**`; `client/**` | when a matching file is read or edited |
| `skills/task-plan`, `resume`, `handoff` | task lifecycle on `dev/active/<slug>/plan.md` + `notes.md`; the plan holds a word-for-word copy of the architecture sections its task names | user-invoked |
| `skills/check` | the Verify commands for the touched areas, through `hooks/lib/pkgmap.sh` | model or user |
| `skills/phase-review` | review by area (server, client, shared, tests) on two axes | user-invoked |
| `skills/diagnose`, `tdd` | feedback-loop debugging; red/green loop | model or user |
| `skills/guard` | `/guard off` stands the git guard down (writes `state/guard-off`), `/guard on` restores it | user-invoked |
| `agents/reviewer.md` | read-only reviewer of one area | spawned by `/phase-review` |
| `agents/tester.md` | checks the running application in a browser through the Playwright MCP server and reports what it saw, with screenshots at 1280 and at 390 wide; edits nothing | spawned on demand |
| `hooks/git-guard.sh` | PreToolUse Bash, per command segment: blocks stash, reset --hard/--merge/--keep, checkout --/./<path>/-f, switch --discard-changes, clean, restore, force-push, deleting main, worktree remove -f, update-ref -d; asks for push, rebase and PRs; scans `bash -c "..."`; ignores heredoc prose; fails closed without jq | every Bash call |
| `hooks/guard-ctl.sh` | backs `/guard` | on demand |
| `hooks/post-edit.sh` | records touched files (Edit/Write, and files a Bash command wrote via `sed -i`, `>`/`>>`, `tee`); formats `.ts`, `.html`, `.css` and `.scss` under the four areas with the project's Prettier when it is installed, and otherwise does nothing | every Edit/Write and every Bash call |
| `hooks/stop-check.sh` | runs pkgmap's checks on the files the session touched, and nothing when it touched none (never the dirty tree: it also holds the other session's files); keeps file:line for tsc, Vitest, the Angular build and print-guard output; blocks the stop once on real errors | every Stop |
| `hooks/print-guard.sh` | flags `console.log` under `server/` and `client/src/`, except `server/index.ts` and the tests; `--staged` reads the index | Stop, `/check`, git pre-commit |
| `hooks/git/pre-commit` | runs `print-guard.sh --staged` | every commit, once `git config core.hooksPath .claude/hooks/git` is set |
| `hooks/session-start.sh` | branch, dirty count, guard state, the hooksPath reminder, active tasks, state GC | startup, resume, clear, compact |
| `hooks/lib/pkgmap.sh` | the one map from paths to checks (Stop hook, `/check`) | called by the above |
| `hooks/tests/*.test.mjs` | `node --test`, zero dependencies, temp state root | `node --test .claude/hooks/tests/*.test.mjs` |
| `standards/CODING-STANDARDS.md` | judgment rules for reviewers | read by `/phase-review` only |
| `state/` (gitignored) | per-session touched lists, error hashes, `red` marker, `git-override`, `guard-off` | runtime |

## The check map (`hooks/lib/pkgmap.sh`)

It follows the Verify section of [CLAUDE.md](CLAUDE.md).

| Area (touched) | Checks |
|---|---|
| server: `server/`; shared: `shared/`; `tests/server/` | `npm run typecheck`, `npm test` |
| tests: `tests/e2e/`, `tests/live/` | `npm run typecheck` |
| client: `client/` | `npm run build` |
| the server side and the client together, a root file (`package.json`, `tsconfig*.json`, `*.config.*`), or `--all` | `npm run check` |
| `--e2e` (only when asked) | adds `npm run e2e` |
| `--live` (only when asked) | adds `npm run test:live`; a skip line when `.env` has no key |
| a `.ts` file under `server/` or `client/src/` | `print-guard.sh` |
| `.claude/hooks/` | the hook tests |

A check whose script `package.json` does not have yet (or with no `package.json`, or before `npm install`) is one
`skip` line with the reason and never a failure: the harness landed before the first task wrote the scripts.

## Layout notes

- Only [.claude/CLAUDE.md](CLAUDE.md) loads as a memory file; there is no root `CLAUDE.md`, and SessionStart warns if
  one appears.
- `.mcp.json` at the repository root is tracked: context7 for library documentation, the Angular CLI server for
  current Angular practice, playwright for browser checks.
- `settings.local.json` (local permissions) and `state/` are ignored by `.claude/.gitignore`.
- The server task and the client task run as two sessions in one folder. Each session's Stop check covers the
  files that session edited; the git guard keeps one session from discarding the other's uncommitted work.

## Tests and maintenance

- `node --test .claude/hooks/tests/*.test.mjs`. Also run by the Stop hook whenever a hook file was edited.
- `/doctor prompt-audit` for stale or conflicting instructions, `/skill-doctor` for unused skills, `/checkup` for the
  setup as a whole, `claude plugin validate .claude/skills` for frontmatter.
- `LA_STOP_DEADLINE` (seconds, default 240) caps the Stop check; `LA_STOP_DRY_RUN=1` prints its commands.

## Known limits

- No agent, skill or setting names a model: everything runs on the model of the session.
- Skill names avoid the bundled `/debug`, `/verify` and `/review`; `resume` deliberately shadows the built-in session
  picker (`claude -r` still works).
- The print guard is a grep: a `console.log` after code on the same line as a comment, or inside a string, can slip
  past or be flagged.
- Commits made with `--no-verify` skip the pre-commit; the Stop check still runs the guard on the touched files.
- The Stop check sees only the edits that `post-edit.sh` recorded. A file changed another way (a generator, a
  script) is not checked at Stop: run `/check` with its path.

## Changelog

- 2026-11-29: adapted to this repository. New: the three rules (`typescript`, `server`, `angular`); the `tester`
  agent; the Angular CLI MCP server; pkgmap rebuilt on the npm scripts of the Verify section, with a skip line for a
  script that does not exist yet and for live tests without a key; Prettier in `post-edit.sh`; the print guard cut
  down to `console.log`; stop-check parsing for the Vitest format; a word-for-word copy of the architecture sections
  in every task plan. Removed: the previous project's stack skills and rules, its pre-PR gate skill, its second
  reviewer agent, the design skills, the pinned models, the gate that asked before a service of that project was
  stopped, its copied session state and its doc links.
