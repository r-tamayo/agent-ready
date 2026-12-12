#!/usr/bin/env bash
# Formats one file. The format-on-edit hook calls it after every edit.
# It must never fail the edit: problems are left for ./scripts/check.sh to report.
set -uo pipefail
cd "$(dirname "$0")/.."
file="${1:-}"
if [ -z "$file" ] || [ ! -f "$file" ]; then exit 0; fi

case "$file" in
  # agent-ready:slot format
  *) ;;
esac
exit 0
