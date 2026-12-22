# Compose UI test on a device

Make the template's Compose UI test cover the first screen, and, if the project has a database, a row being added.

- Ask before starting an emulator if none is running, and stop only one you started.
- Run it with `./gradlew connectedDebugAndroidTest`.

## Done when
- [ ] The test passes on a device or emulator, and fails when the expected text is changed
