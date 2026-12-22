*.kt|*.kts)
  if command -v ktlint >/dev/null 2>&1; then
    ktlint --format --log-level=error "$file"
  else
    echo "format: skipped, ktlint is not installed. Fix: brew install ktlint" >&2
  fi
  ;;
