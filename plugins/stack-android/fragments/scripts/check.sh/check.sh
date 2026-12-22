echo "== android ($MODE)"
if [ "$MODE" = "fast" ]; then
  ./gradlew --quiet --console=plain detekt test
else
  ./gradlew --quiet --console=plain detekt test lintDebug assembleDebug
fi
