# Background work with WorkManager

The wiring only; the first feature that needs background work adds its own worker.

- Add WorkManager and its test library. If the dependency injection library creates workers, connect its worker factory and turn off WorkManager's default initializer in the manifest, as that library's documentation says.
- Add one example `CoroutineWorker` that gets a dependency through its constructor, with a test. The first real worker replaces it.

## Done when
- [ ] A test runs the example worker with `work-testing` and it succeeds
- [ ] The app starts with the worker factory connected
