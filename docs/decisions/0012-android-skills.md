# 0012. Official skills for Android projects

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question C12 (Android)

## Decision

**Installed at creation** (project scope, pinned):

| Skill | Source | When |
|---|---|---|
| `android-cli` | Google (`android/skills`) | always |
| `navigation-3` | Google | always |
| `edge-to-edge` | Google | always |
| `testing-setup` | Google | always (used by the foundation step) |
| `koin-setup` | InsertKoin (`koin-skills`) | only when DI = Koin |

**Listed in the AGENTS.md fragment as "add when needed"**, with the exact command: `adaptive`, `jetpack-compose-performance`, `r8-analyzer`, `play-policy-insights`, `android-permissions-security`, `android-intent-security`, `anr-audit-and-fix`, `android-profiler`, and feature-specific ones (`camerax`, billing, credentials…).

**Install and pin**

- `module.yaml` lists each skill's official repo, folder and the commit that was read. The `install-skills` script copies that folder at that commit, plus the repo's license, into the project's `.claude/skills/`. It never overwrites a skill that differs.
- Don't use `android skills add` for these: it always fetches the latest version, and it doesn't carry Koin's skill. Never use `android init`: it installs globally into every detected agent, breaking project scope (0009).
- Every skill's `SKILL.md` is read before it is pinned or re-pinned.

**Guard rails the AGENTS.md fragment must add** (found reading the skills, 2026-12-22)

- `testing-setup` installs Hilt when it finds no DI, and suggests JaCoCo, Robolectric and Dropshots. DI is set up first, and only the test tools chosen for the project are added.
- `koin-setup` ends by proposing Kotzilla, a third-party runtime service that needs an account. It is not proposed unless the developer asks.

**Not installed**

- Ktor, Room 3, Maestro: no official skills found; community skills are not used (research §11.4). The module's rules and `failure_modes` cover them.
- JetBrains Kotlin skills: migration tools, not useful for a new app.

## Why

- Few skills, each used by the preset, avoids instruction bloat and tool-choice degradation (research §10.3, §11.4).
- Official sources stay current with their libraries; models know Navigation 3 and the Koin compiler plugin poorly.

## Sources

[Browse Android skills](https://developer.android.com/tools/agents/android-skills/browse) · [Koin Setup skill](https://composables.com/skills/insertkoinio-koin-setup) · [Kotlin AI skills](https://kotlinlang.org/docs/kotlin-ai-skills.html). Skill list checked with Android CLI 1.1.17205650 on 2026-12-12; skills read and pinned on 2026-12-22.
