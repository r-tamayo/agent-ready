# 0010. Android stack: scaffold and recommended preset

- **Status:** Accepted (2026-12-12)
- **Applies:** the model in 0009 to the `stack-android` module

## Scaffold

`android create --name=<name> --application-id=<id> --namespace=<id> --min-sdk=<n> --output=<dir> empty-activity`, run non-interactively with `--no-metrics`. Requires Android CLI ≥ 1.1 and the SDK platform the template targets (37 at the time of writing; its package is `platforms/android-37.0`); the module checks both before scaffolding. The CLI has no dry run, so the plan shown before scaffolding lists the command.

Checked with Android CLI 1.1.17205650 on 2026-12-12. The `empty-activity` template already provides: AGP 9 with built-in Kotlin, Kotlin 2.3, Gradle KTS, version catalog, Compose + Material 3, single activity, Navigation 3, ViewModel + repository, kotlinx.serialization, JUnit + coroutines-test, a Compose UI test. It is a single module, default minSdk 24.

## Fixed tier (never asked)

Everything the template provides, plus: KSP only (never kapt), detekt + ktlint, Turbine, edge-to-edge.

"Use when needed" rules (in the AGENTS.md fragment, not installed up front): DataStore, never SharedPreferences; Coil for images; WorkManager for background work.

## Choices

| Capability | Recommended | Step-by-step alternatives |
|---|---|---|
| Structure | Feature modules: `app`, `core:*`, `feature:*`, with Gradle convention plugins | single `:app` module |
| DI | Koin annotations with the Koin compiler plugin (build-time graph checks) | Hilt |
| Local DB | Room 3 | SQLDelight · none |
| Network | Ktor client | Retrofit · none |
| E2E | Maestro | Compose UI tests only |
| Background work | none | WorkManager |

Always asked, even in Recommended: app name, package id, min SDK (default 26).

Backend is not a setup choice; it comes with `/add backend` (0009).

## Foundation step (Recommended)

Splits the template into feature modules with convention plugins, wires Koin, Room 3 and Ktor, adds detekt, ktlint, Turbine and a Maestro smoke flow, and updates library versions to current stable.

Carried out by hand on a real template app on 2026-12-22 (Gradle 9.9.4, AGP 9.5.3, Kotlin 2.4.20, Koin 4.2.2 with compiler plugin 1.2.4, Room 3.0.3, Ktor 3.6.3). What it changed here:

- **`kotlin.incremental=false` with Koin.** Otherwise a removed definition isn't noticed until a clean build. The trial app is small, so the cost in a large one is unknown.
- **R8 is on from the start** in release builds; the template has it off.
- The steps for the other options (single module, Hilt, SQLDelight, Retrofit, Compose UI tests only, WorkManager) have not been carried out yet.

## Why

- **Koin:** simple, Kotlin-first and multiplatform; its compiler plugin (2026) removed its main weakness, runtime-only graph errors. Annotations rather than the DSL, as Koin's own setup skill recommends for new projects: definitions are discovered across Gradle modules. Hilt stays available as the official Google option.
- **Room 3:** official, stable since July 2026, multiplatform, coroutine-first, KSP-only.
- **Ktor:** pairs with a Kotlin-first, Koin-based stack and works in KMP; Retrofit remains the classic alternative.
- **Maestro over Journeys:** Maestro flows are plain files that run the same way every time, so they work as a pass/fail check. Journeys has an AI agent interpret the steps on every run, which suits exploration, not a gate.

## Sources

- Android CLI: [create](https://developer.android.com/tools/agents/android-cli/commands/create) · [overview](https://developer.android.com/tools/agents/android-cli) · [Journeys](https://developer.android.com/tools/agents/android-cli/journeys)
- [Koin vs Hilt](https://insert-koin.io/docs/intro/koin-vs-hilt) · [Koin compile-time safety](https://insert-koin.io/docs/reference/koin-compiler/compile-safety)
- [Room 3.0](https://android-developers.googleblog.com/2026/03/room-30-modernizing-room.html) · [Navigation 3 stable](https://android-developers.googleblog.com/2025/11/jetpack-navigation-3-is-stable.html)
- [Retrofit vs Ktor](https://proandroiddev.com/when-to-use-retrofit-and-when-to-use-ktor-a-guide-for-android-developers-918491dcf69a) · [Android architecture in 2026](https://proandroiddev.com/square-built-android-jetbrains-rebuilt-it-why-android-architecture-is-shifting-in-2026-3c4b3bd76f71)
