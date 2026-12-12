#!/usr/bin/env bash
# PostToolUse hook (ADR 0006): formats the file Claude just edited.
# Never blocks: always exits 0, formatting problems surface in ./scripts/check.sh.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

file=$(node -e '
let s = ""; process.stdin.on("data", d => (s += d)).on("end", () => {
  try { const i = JSON.parse(s); process.stdout.write(i.tool_input?.file_path ?? ""); } catch {}
});' 2>/dev/null)

if [ -n "$file" ] && [ -x scripts/format.sh ]; then
  scripts/format.sh "$file" >/dev/null 2>&1 || true
fi
exit 0
