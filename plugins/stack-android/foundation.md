# Quality tools and current versions

- **Gradle first.** Update the wrapper to the current version, with its `distributionSha256Sum`. Then run `./gradlew updateDaemonJvm --jvm-version=17`, so Gradle always starts on that Java version. Without it, the build depends on whichever Java is the default, and an older Gradle fails on a newer one ("Unsupported class file major version").
- **Versions.** Update the version catalog to current stable. A library can need a newer Android SDK than `compileSdk`: the build then fails with "requires libraries and applications that depend on it to compile against version ...". Take the newest version that works with the installed SDK, or ask to install the newer one. When a compiler plugin (such as Koin's or KSP) limits the Kotlin version, use the newest Kotlin it supports.
- **detekt.** Apply it to every module, with `buildUponDefaultConfig = true` and `config/detekt/detekt.yml` holding only the differences: composables may have capitalized names, many parameters and long bodies; private `@Preview` functions count as used; `MagicNumber` is off, since Compose sizes and colors trigger it constantly.
- **ktlint.** `.editorconfig` with `ktlint_code_style = android_studio`, the template's 2-space indentation, `max_line_length = 120`, and `ktlint_function_naming_ignore_when_annotated_with = Composable`. Format every Kotlin file once with `scripts/format.sh`.
- **Template leftovers.** Fix what detekt reports instead of silencing it: the unused `onItemClick`, the TODO comment, and the file named differently from the one declaration in it.
- **Release build.** Turn on `isMinifyEnabled` and `isShrinkResources`, and create the `proguard-rules.pro` the build file refers to; the template leaves it out. Starting with R8 on is much easier than adding it to a finished app.
- **Tests.** Add Turbine for testing flows. Add `espresso-core` as a direct `androidTestImplementation` dependency where Compose UI tests run: the older version that Compose brings in crashes on current Android ("NoSuchMethodException: InputManager.getInstance"). The template's UI test also looks for "Hello Sample1!", while the screen shows "Hello Sample1 !".
- **`.gitignore`.** Ignore `build/` in every folder, not only the root, and `.kotlin/`.

## Done when
- [ ] `./scripts/check.sh` passes, and fails when a detekt rule is broken
- [ ] `./scripts/check.sh --fast` takes under a minute after a one-line change
- [ ] `./gradlew assembleRelease` builds with R8 on
- [ ] `git status` is clean after a build
