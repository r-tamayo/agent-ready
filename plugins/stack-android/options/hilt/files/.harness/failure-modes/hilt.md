# Hilt failure modes

- **Scoped without a reason:** `@Singleton` on a stateless class keeps it in memory for the whole app.
- **Leaked screen:** a `@Singleton` holds an `Activity`. Use `@ApplicationContext` when it needs a context.
- **Entry point missing:** an Activity that needs injection has no `@AndroidEntryPoint`, or the Application has no `@HiltAndroidApp`.
