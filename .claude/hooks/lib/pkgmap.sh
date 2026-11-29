#!/usr/bin/env bash
# Map touched paths to the checks that cover them. Single source of truth for
# stop-check.sh and /check.
#
#   pkgmap.sh [--all] [--e2e] [--live] <path>...
#
# Output: one check per line, tab-separated:  <label> <cwd relative to root> <command>
# A "skip" label carries a reason instead of a command.
#
# The map follows the Verify section of .claude/CLAUDE.md:
#   server, shared   server/, shared/, tests/server/   typecheck (npm run typecheck), test (npm test)
#   tests            tests/e2e/, tests/live/           typecheck (their suites run only when asked)
#   client           client/                           build (npm run build)
#   everything       --all, a root file (package.json, tsconfig*.json, *.config.*), or the server
#                    side and the client touched together: check (npm run check, the three in one)
#   --e2e adds e2e (npm run e2e) and --live adds live (npm run test:live). Neither runs on its
#   own: Playwright takes minutes, and the live tests need the key and cost money.
#   A .ts file under server/ or client/src also gets print-guard; .claude/hooks/ gets the hook
#   self-test.
# A check whose script package.json does not have yet (or with no package.json, or before
# npm install) is one skip line that says why, never a failure.
# Order: check or typecheck, test, build; then e2e, live, print-guard, hooks.
set -uo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/tools.sh"

all=0
e2e=0
live=0
paths=()
for a in "$@"; do
  case "$a" in
    --all) all=1 ;;
    --e2e) e2e=1 ;;
    --live) live=1 ;;
    *) paths+=("$a") ;;
  esac
done

want_types=0 want_test=0 want_build=0 want_hooks=0
guard_files=()

if [[ ${#paths[@]} -gt 0 ]]; then
  for p in "${paths[@]}"; do
    rel="$(la_rel "$p")"
    [[ -z "$rel" ]] && continue
    case "$rel" in
      node_modules/*|*/node_modules/*|dist/*|*/dist/*|*/.angular/*) continue ;;
    esac
    case "$rel" in
      server/*|shared/*|tests/server/*) want_types=1 want_test=1 ;;
      tests/*) want_types=1 ;;
      client/*) want_build=1 ;;
      .claude/hooks/*) want_hooks=1 ;;
      */*) ;;
      package.json|tsconfig*.json|*.config.ts|*.config.js|*.config.mjs) all=1 ;;
    esac
    case "$rel" in
      server/*.ts|client/src/*.ts) [[ -f "$LA_ROOT/$rel" ]] && guard_files+=("$rel") ;;
    esac
  done
fi

[[ $all -eq 1 ]] && want_hooks=1

emit() { printf '%s\t%s\t%s\n' "$1" "$2" "$3"; }
skip() { emit skip . "$1"; }

# $1 = label, $2 = npm script. Emits the check, or the one reason it cannot run yet.
npm_check() {
  local cmd="npm run $2"
  [[ "$2" == "test" ]] && cmd="npm test"
  if [[ ! -f "$LA_ROOT/package.json" ]]; then
    skip "$cmd: package.json does not exist yet"
  elif ! la_has_script "$2"; then
    skip "$cmd: package.json has no \"$2\" script yet"
  elif [[ ! -d "$LA_ROOT/node_modules" ]]; then
    skip "$cmd: node_modules is missing, run npm install first"
  else
    emit "$1" . "$cmd"
  fi
}

if [[ $all -eq 1 ]] || { [[ $want_types -eq 1 || $want_test -eq 1 ]] && [[ $want_build -eq 1 ]]; }; then
  npm_check check check
else
  [[ $want_types -eq 1 ]] && npm_check typecheck typecheck
  [[ $want_test -eq 1 ]] && npm_check test test
  [[ $want_build -eq 1 ]] && npm_check build build
fi

[[ $e2e -eq 1 ]] && npm_check e2e e2e

if [[ $live -eq 1 ]]; then
  # The key is only tested for presence; its value is never read into a variable or printed.
  if [[ -z "${OPENAI_API_KEY:-}" ]] && ! grep -Eqs '^[[:space:]]*OPENAI_API_KEY=[^[:space:]#]' "$LA_ROOT/.env"; then
    skip "npm run test:live: no OPENAI_API_KEY in .env; the live tests need the key, stop and tell Kfir"
  else
    npm_check live test:live
  fi
fi

guard="bash $LA_INFRA_DIR/hooks/print-guard.sh"
if [[ $all -eq 1 ]]; then
  if [[ -d "$LA_ROOT/server" || -d "$LA_ROOT/client/src" ]]; then
    emit print-guard . "$guard --all"
  fi
elif [[ ${#guard_files[@]} -gt 0 ]]; then
  emit print-guard . "$guard ${guard_files[*]}"
fi

[[ $want_hooks -eq 1 ]] && emit hooks . "node --test $LA_INFRA_DIR/hooks/tests/*.test.mjs"

exit 0
