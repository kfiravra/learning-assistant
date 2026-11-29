#!/usr/bin/env bash
# Shared helpers for the hooks. Source this file; do not execute it.
# Every path derives from this file's location, so the hooks work from any checkout.

LA_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LA_INFRA_DIR="$(cd "$LA_LIB_DIR/../.." && pwd)"
LA_ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$LA_INFRA_DIR/.." && pwd)}"
# Tests point this at a temp dir so they never touch live session state.
LA_STATE_ROOT="${LA_STATE_ROOT:-$LA_INFRA_DIR/state}"
# Written by /guard off, removed by /guard on. While present, git-guard.sh
# stands down and session-start.sh says so.
LA_GUARD_OFF="$LA_STATE_ROOT/guard-off"

# Every hook parses its stdin with jq. Without it a hook cannot tell a safe
# command from a destructive one, so the caller decides how to fail:
#   la_require_jq block   -> exit 2 (PreToolUse: refuse the tool call)
#   la_require_jq report  -> print one line, exit 0 (Stop/PostToolUse/SessionStart)
la_require_jq() {
  command -v jq >/dev/null 2>&1 && return 0
  local msg="jq is not installed; the Claude Code hooks cannot parse their input. Install it (sudo apt install jq) and retry."
  if [[ "${1:-report}" == "block" ]]; then
    printf 'BLOCKED by %s: %s\n' "$(basename "$0")" "$msg" >&2
    exit 2
  fi
  printf '%s: %s\n' "$(basename "$0")" "$msg"
  exit 0
}

# Per-session state directory (created on demand).
la_state_dir() {
  local d="$LA_STATE_ROOT/${1:-nosession}"
  mkdir -p "$d" 2>/dev/null
  printf '%s' "$d"
}

# Absolute or relative path -> path relative to LA_ROOT. Empty when outside the project.
la_rel() {
  local p="$1"
  case "$p" in
    "$LA_ROOT"/*) printf '%s' "${p#"$LA_ROOT"/}" ;;
    /*) printf '' ;;
    *) printf '%s' "$p" ;;
  esac
}

# True when the root package.json has a script of this name. There is one package.json
# for the whole repository (one install, all scripts).
la_has_script() {
  [[ -f "$LA_ROOT/package.json" ]] || return 1
  jq -e --arg s "$1" '(.scripts[$s] // "") | length > 0' "$LA_ROOT/package.json" >/dev/null 2>&1
}

# Prints the project's own Prettier (the version it pins) or returns 1. Never a global
# one: a formatter the project did not install must not rewrite its files.
la_prettier() {
  local b="$LA_ROOT/node_modules/.bin/prettier"
  if [[ -x "$b" ]]; then
    printf '%s' "$b"
    return 0
  fi
  return 1
}

# One-key JSON object, e.g. la_json systemMessage "text".
la_json() {
  jq -cn --arg k "$1" --arg v "$2" '{($k): $v}'
}
