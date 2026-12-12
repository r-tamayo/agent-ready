#!/usr/bin/env bash
# Stop hook (ADR 0006): before the agent stops, run ./scripts/check.sh --fast.
# On failure it blocks the stop (exit 2) and hands the output back to the agent.
# Guards: skips if nothing changed since the last green run; allows one retry per stop
# (when Claude is already continuing because of this hook, it lets the stop through).
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

active=$(node -e '
let s = ""; process.stdin.on("data", d => (s += d)).on("end", () => {
  try { process.stdout.write(String(JSON.parse(s).stop_hook_active === true)); } catch { process.stdout.write("false"); }
});' 2>/dev/null)
if [ "$active" = "true" ]; then exit 0; fi

git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
scratch=.agent/scratch
mkdir -p "$scratch"

# Fingerprint of the working tree: HEAD plus every uncommitted change.
# Excludes .agent/ so the hook's own logs never count as a change.
state=$( {
  git rev-parse HEAD 2>/dev/null
  git status --porcelain -- . ':!.agent'
  git diff HEAD -- . ':!.agent' 2>/dev/null
  git ls-files -o --exclude-standard -z -- . ':!.agent' | xargs -0 git hash-object -- 2>/dev/null
} | git hash-object --stdin)
if [ -f "$scratch/last-green" ] && [ "$(cat "$scratch/last-green")" = "$state" ]; then exit 0; fi

if ./scripts/check.sh --fast >"$scratch/check-fast.log" 2>&1; then
  echo "$state" >"$scratch/last-green"
  exit 0
fi

{
  echo "./scripts/check.sh --fast failed. Fix the problems below before finishing."
  echo "Full log: $scratch/check-fast.log"
  echo "---"
  tail -n 40 "$scratch/check-fast.log"
} >&2
exit 2
