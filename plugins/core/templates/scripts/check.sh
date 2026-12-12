#!/usr/bin/env bash
# The one check. Agents run it before saying a task is done; CI runs the same.
# Usage: ./scripts/check.sh [--fast]
#   --fast  quick subset, used by the stop-until-green hook
set -euo pipefail
cd "$(dirname "$0")/.."
MODE=full
if [ "${1:-}" = "--fast" ]; then MODE=fast; fi

echo "== docs"
node .harness/bin/docs-check.js .

# agent-ready:slot check

echo "check: ok ($MODE)"
