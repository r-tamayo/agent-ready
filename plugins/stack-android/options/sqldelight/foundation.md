# Database with SQLDelight

One small table that the template's screen reads from and writes to, so the whole path is proven.

- With modules, this is `core:database`. Apply the SQLDelight Gradle plugin there, with the Android driver and the `coroutines-extensions` artifact.
- The table and its named queries live in a `.sq` file. Generate the first schema file (`generateMainDatabaseSchema`; the name follows the database's) and commit it, so migrations can be verified later.
- The repository maps generated rows to app models. Generated types don't leave the data layer.
- The screen gets a button that adds a row, so the change shows up through the `Flow`.
- Test the queries with the in-memory JVM driver, in the unit tests.

## Done when
- [ ] The query tests pass in `./scripts/check.sh`
- [ ] `./gradlew verifySqlDelightMigration` passes
- [ ] A row added in the app is still there after closing and reopening it
