# Dependency injection with Koin

Use the `koin-setup` skill, with annotations and the compiler plugin. Check in the plugin's release notes which Koin and Kotlin versions it supports.

- With convention plugins, add one for Koin (compiler plugin, BOM, `koin-core`, `koin-annotations`) and apply it in the feature plugin.
- An `Application` class with `@KoinApplication` calls `startKoin<...>` from `org.koin.plugin.module.dsl`. Register it in the manifest.
- Give each Gradle module that defines something its one root Koin module (see `AGENTS.md`). `app` depends directly on every such module, because the check only sees what is on its compile classpath.
- Replace the template's hand-made repository and ViewModel creation with `@Singleton` and `@KoinViewModel`; the screen gets its ViewModel with `koinViewModel()`.
- **Set `kotlin.incremental=false` in `gradle.properties`,** with a comment saying why. With incremental compiling, a removed definition stays in the generated code and the graph check still passes, so the mistake only shows in a clean build (seen with compiler plugin 1.2.4 and Kotlin 2.4.20).

## Done when
- [ ] The app starts and shows the first screen with its ViewModel from Koin
- [ ] Removing the repository's `@Singleton`, without a clean build, fails with a `[KOIN-...]` error
- [ ] Adding a constructor parameter that nothing provides fails the same way
