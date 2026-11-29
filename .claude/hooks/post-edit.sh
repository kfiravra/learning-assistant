#!/usr/bin/env bash
# PostToolUse hook for Edit|Write and for Bash.
# 1. Records the touched paths for stop-check.sh (per-session state).
#    Edit/Write: the file_path. Bash: files the command wrote through `sed -i`,
#    `>`/`>>` redirects or `tee`, resolved against the command's cwd and kept only
#    when they exist. In bypass mode edits go through Bash, and before this the
#    Stop check never saw them (2026-11-01).
# 2. Formats each touched .ts, .html, .css or .scss file under server/, shared/, client/ or
#    tests/ with the project's own Prettier (node_modules/.bin/prettier). When Prettier is
#    not installed it does nothing. Markdown is never formatted: the guidelines and the
#    tutor rules are prompt text.
# Always exits 0; a file Prettier cannot parse surfaces in the type check, not here.

source "$(dirname "${BASH_SOURCE[0]}")/lib/tools.sh"
la_require_jq report

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // empty' 2>/dev/null)
sid=$(printf '%s' "$input" | jq -r '.session_id // empty' 2>/dev/null)

files=()
if [[ "$tool" == "Bash" ]]; then
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null)
  [[ -z "$cmd" ]] && exit 0
  cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
  base="${cwd:-$LA_ROOT}"
  flat=$(printf '%s' "$cmd" | tr '\n\t' '  ' | sed "s/'//g; s/\"//g; s/  */ /g")
  candidates=()
  # redirect targets: anything after > or >> that is not a descriptor
  mapfile -t -O "${#candidates[@]}" candidates < <(printf '%s' "$flat" \
    | grep -oE '(^|[^<>&0-9])>>? *[^ ;&|<>]+' | sed 's/.*>>\? *//')
  # tee targets: every non-option word after tee up to the next operator
  mapfile -t -O "${#candidates[@]}" candidates < <(printf '%s' "$flat" \
    | grep -oE '(^|[ ;&|])tee( -[a-zA-Z]+)*( [^ ;&|<>-][^ ;&|<>]*)+' | sed 's/.*tee//; s/ -[a-zA-Z]*//g' | tr ' ' '\n')
  # sed -i segments: every word of the segment; the existence check below keeps the files
  mapfile -t -O "${#candidates[@]}" candidates < <(printf '%s\n' "$flat" \
    | sed 's/&&\|||\||\|;/\n/g' | grep -E '(^| )sed( [^ ]+)* -i' | tr ' ' '\n')
  for tok in "${candidates[@]}"; do
    [[ -z "$tok" || "$tok" == -* || "$tok" == "sed" ]] && continue
    abs="$tok"
    [[ "$abs" != /* ]] && abs="$base/$tok"
    [[ -f "$abs" ]] || continue
    abs="$(cd "$(dirname "$abs")" 2>/dev/null && pwd)/$(basename "$abs")"
    rel="$(la_rel "$abs")"
    [[ -n "$rel" ]] && files+=("$rel")
  done
else
  fp=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty' 2>/dev/null)
  [[ -z "$fp" ]] && exit 0
  rel="$(la_rel "$fp")"
  [[ -n "$rel" ]] && files+=("$rel")   # empty = outside the project (auto-memory, scratchpad)
fi

[[ ${#files[@]} -eq 0 ]] && exit 0
touched="$(la_state_dir "$sid")/touched"
printf '%s\n' "${files[@]}" | sort -u >> "$touched"

prettier="$(la_prettier)" || exit 0
for rel in "${files[@]}"; do
  case "$rel" in
    *node_modules/*|*/dist/*|*/.angular/*) continue ;;
  esac
  case "$rel" in
    server/*|shared/*|client/*|tests/*) ;;
    *) continue ;;
  esac
  case "$rel" in
    *.ts|*.html|*.css|*.scss)
      # From the root, so Prettier finds the project's configuration and ignore file.
      (cd "$LA_ROOT" && "$prettier" --write --log-level warn "$rel") >/dev/null 2>&1 || true ;;
  esac
done
exit 0
