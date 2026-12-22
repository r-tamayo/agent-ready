# Koin failure modes

- **Undiscovered module:** a root module is missing `@Module`, `@Configuration` or `@ComponentScan`. The build passes and the app crashes with `NoDefinitionFoundException`.
- **Wrong import:** `startKoin` comes from `org.koin.core.context` instead of `org.koin.plugin.module.dsl`, so annotated modules aren't discovered.
- **Leaked screen:** a `@Singleton` holds an `Activity` or another short-lived object.
- **ViewModel as a singleton:** a ViewModel is `@Singleton` instead of `@KoinViewModel`, so it is never cleared.
- **Graph check that misses:** `kotlin.incremental=false` was removed from `gradle.properties`. A deleted definition then stays in the generated code, and only a clean build reports it.
