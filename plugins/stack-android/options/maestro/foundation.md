# End-to-end flow with Maestro

One flow in `.maestro/` that starts the app with `clearState: true`, checks the first screen by its text, and, if the project has a database, adds a row and sees it appear.

- Ask before starting an emulator if none is running, and stop only one you started.
- Install the debug build with `./gradlew installDebug`, then run `maestro test .maestro/`.
- On a Mac, Maestro also asks Xcode for its simulators, even for Android. If it hangs without output, run `xcrun simctl list`: if that hangs too, the problem is the Xcode setup, not the flow.

## Done when
- [ ] The flow passes on a device or emulator, and fails when the expected text is changed
