## Modules

    app  →  feature:*  →  core:*

- **`app`:** entry point. Owns the navigation graph and starts dependency injection. The only module that knows every feature.
- **`feature:<name>`:** one feature's screens and ViewModels. Never depends on another feature; `app` connects them.
- **`core:<name>`:** shared code, such as `core:data`, `core:database`, `core:network` and `core:designsystem`. Never depends on a feature.
- **`build-logic`:** Gradle convention plugins. A new module applies one instead of copying build settings.

Keep everything a module doesn't need to share `internal`.
