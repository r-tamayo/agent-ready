# Dependency injection with Hilt

Set up Hilt with its Gradle plugin and KSP. Check in its release notes that it supports this project's AGP and Kotlin versions.

- With convention plugins, add one for Hilt and apply it in the feature plugin.
- An `Application` class with `@HiltAndroidApp`, registered in the manifest, and `@AndroidEntryPoint` on `MainActivity`.
- Replace the template's hand-made repository and ViewModel creation: a `@Binds` module for the repository, `@HiltViewModel` for the ViewModel, and `hiltViewModel()` in the screen.

## Done when
- [ ] The app starts and shows the first screen with its ViewModel from Hilt
- [ ] Removing the repository's binding fails the build
