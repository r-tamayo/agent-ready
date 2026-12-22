# Database with Room 3

One small table that the template's screen reads from and writes to, so the whole path is proven.

- With modules, this is `core:database`, with a convention plugin for Room. Room 3 is `androidx.room3` everywhere: the Gradle plugin, `room3-runtime`, `room3-compiler` through KSP, and `room3-testing`. Add `androidx.sqlite:sqlite-bundled` and pass `BundledSQLiteDriver()` to the builder.
- Export schemas to the module's `schemas/` folder and commit them. Add that folder to the `androidTest` assets, where migration tests look for it.
- The repository maps entities to app models. Entities and DAOs don't leave the data layer.
- The screen gets a button that adds a row, so the change shows up through the `Flow`.
- Test the DAO on a device or emulator with an in-memory database.

## Done when
- [ ] The first schema file (`1.json`) is committed
- [ ] The DAO test passes on a device or emulator
- [ ] A row added in the app is still there after closing and reopening it
