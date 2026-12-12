#!/usr/bin/env bash
# The one check (ADR 0004/0006): agents run it before saying "done", CI runs the same.
# Usage: ./scripts/check.sh [--fast]   (--fast is accepted for the stop hook; this repo's check is already fast)
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -d node_modules ]; then
  echo "check: node_modules missing. Fix: run 'npm ci' first." >&2
  exit 1
fi

echo "== typecheck"
npx tsc
echo "== unit tests"
node --test --test-reporter=dot "scripts/src/**/*.test.ts"
echo "== docs"
node scripts/src/docs-check.ts .
echo "== bundles"
npm run -s build
if [ -n "${CI:-}" ] && ! git diff --quiet -- plugins/core/dist; then
  echo "check: bundles in plugins/core/dist are out of date. Fix: run 'npm run build' and commit the result." >&2
  exit 1
fi
echo "check: ok"
