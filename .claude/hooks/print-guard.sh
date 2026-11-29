#!/usr/bin/env bash
# Flags console.log( in product source:
#   server/**/*.ts       except server/index.ts, the one file that may log
#   client/src/**/*.ts   it would ship to every student's browser
# console.error and console.warn pass: the error handler uses console.error.
# Exempt: *.spec.ts, *.test.ts, and build or dependency output. The tests live in tests/, which
# is not scanned at all. Lines that start as a comment are skipped (a commented-out call is
# dead code: a review finding, not this).
#
#   print-guard.sh [file...]   the given files, as they are in the working tree
#   print-guard.sh --staged    the staged blobs (hooks/git/pre-commit), so a partially
#                              staged file is judged by what will be committed
#   print-guard.sh --all       every tracked and untracked file under server/ and client/src/
#
# Prints `path:line: code` per hit, then one hint per side; exit 1 on any hit.
# Runs from the Stop hook and /check (lib/pkgmap.sh) and from the git pre-commit.
source "$(dirname "${BASH_SOURCE[0]}")/lib/tools.sh"

mode=files
files=()
for a in "$@"; do
  case "$a" in
    --staged) mode=staged ;;
    --all) mode=all ;;
    *) files+=("$a") ;;
  esac
done

cd "$LA_ROOT" 2>/dev/null || exit 0
case "$mode" in
  staged) mapfile -t files < <(git diff --cached --name-only --diff-filter=ACMR 2>/dev/null) ;;
  all) mapfile -t files < <(git ls-files --cached --others --exclude-standard -- server client/src 2>/dev/null) ;;
esac

exempt() {
  case "$1" in
    */node_modules/*|*/dist/*|*/.angular/*) return 0 ;;
    server/index.ts) return 0 ;;
    *.spec.ts|*.test.ts) return 0 ;;
  esac
  return 1
}

pat='(^|[^A-Za-z0-9_$.])console\.log[[:space:]]*\('
hits=0
sides=""
for f in "${files[@]}"; do
  rel="$(la_rel "$f")"
  [[ -z "$rel" ]] && continue
  case "$rel" in
    server/*.ts) side=server ;;
    client/src/*.ts) side=client ;;
    *) continue ;;
  esac
  exempt "$rel" && continue
  if [[ "$mode" == staged ]]; then
    content=$(git show ":$rel" 2>/dev/null) || continue
  else
    [[ -f "$rel" ]] || continue
    content=$(<"$rel")
  fi
  found=$(printf '%s\n' "$content" | grep -nE "$pat" | grep -vE '^[0-9]+:[[:space:]]*(//|/\*|\*)')
  [[ -z "$found" ]] && continue
  while IFS= read -r line; do
    code="${line#*:}"
    code="${code#"${code%%[![:space:]]*}"}"
    printf '%s:%s: %s\n' "$rel" "${line%%:*}" "$code"
    hits=$((hits + 1))
  done <<<"$found"
  [[ "$sides" == *"$side"* ]] || sides+=" $side"
done

(( hits == 0 )) && exit 0
for s in $sides; do
  case "$s" in
    server) echo "  server: only server/index.ts may log; the error handler uses console.error. Delete the call." ;;
    client) echo "  client: console.log ships to every student's browser; delete it (console.warn and console.error stay allowed)." ;;
  esac
done
echo "print-guard: $hits console.log call(s) in product source (server/index.ts, specs and tests/ are exempt)."
exit 1
