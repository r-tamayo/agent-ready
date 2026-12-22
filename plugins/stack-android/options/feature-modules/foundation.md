# Feature modules

Split the template into the modules described in `ARCHITECTURE.md`:

- **`build-logic`**, an included build with convention plugins: one each for the application, a library, Compose, and a feature. The feature plugin applies the library and Compose ones and adds what every feature needs. SDK levels, Java version, detekt and test libraries are set there once.
- **`app`**: `MainActivity`, the navigation graph and the manifest.
- **`core:data`** gets the repository, **`core:designsystem`** gets the theme.
- **`feature:main`** gets the template's screen, its ViewModel, navigation key, strings and tests.

Details that matter:

- AGP 9 compiles Kotlin itself, so don't apply `org.jetbrains.kotlin.android`.
- Plugins that `build-logic` depends on are applied in modules by id, without a version, and leave the catalog's `[plugins]` section.
- List the convention plugins in the root `build.gradle.kts` with `apply false`, so every module shares one copy of them.
- **Enforce the module rules in `build-logic`:** the build fails when a `feature` depends on another feature or on `app`, or a `core` module depends on a feature or on `app`. The message names both modules and says how to fix it.

## Done when
- [ ] The app builds from its modules, and each module's build file holds only what is particular to it
- [ ] A dependency from `core:data` to `feature:main` fails the build with a message that says how to fix it
- [ ] The unit tests moved with their code and still run
