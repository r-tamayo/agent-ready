# Android failure modes

Mistakes to check for in every change. Options add their own files next to this one.

- **State lost:** input or selection disappears on rotation or after Android closes the app. Use `rememberSaveable` or `rememberSerializable` in composables, and `SavedStateHandle` in ViewModels.
- **Swallowed cancellation:** a broad `catch (e: Exception)` or `runCatching` around a suspend call catches `CancellationException`. Catch specific types, or rethrow it.
- **Work on the main thread:** files, database, network or heavy parsing without moving to an injected background dispatcher.
- **Work outside its scope:** `GlobalScope`, or a scope nobody cancels.
- **Hidden content:** text fields or buttons end up behind the system bars or keyboard, or get padding twice.
- **State collected without the lifecycle:** `collectAsState()` instead of `collectAsStateWithLifecycle()` keeps working in the background.
- **Side effect in composition:** a composable starts work or changes state directly in its body instead of in an event or an effect.
- **Missing states:** a screen handles only success, not loading, empty and error.
- **Exposed component:** an `exported="true"` component or a deep link trusts its input without checking it.
- **Broken release build:** code used through reflection has no keep rule, so it works in debug and crashes after R8.
- **Not accessible:** an icon button has no `contentDescription`, or a touch target is smaller than 48 dp.
