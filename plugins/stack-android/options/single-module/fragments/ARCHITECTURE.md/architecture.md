## Packages

One Gradle module, `app`, split by package:

- **`feature.<name>`:** one feature's screens and ViewModels. Never imports another feature.
- **`data`:** repositories and data sources (`data.database`, `data.network`). Never imports a feature.
- **`ui`:** theme and shared composables.

Navigation and dependency injection start in the root package, the only place that knows every feature.
