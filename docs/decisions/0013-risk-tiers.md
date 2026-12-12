# 0013. Risk tiers

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question D13

## Decision

Each change gets a tier: the **higher** of the spec's `risk:` field and the tier a script computes from the paths the diff touches.

| Tier | Typical changes | Flow in `/feature` |
|---|---|---|
| **low** | docs, tests only, UI text/styling, refactors covered by tests | build → `check.sh` → short summary → commit. No reviewer. |
| **medium** (default) | feature code | spec → build → `check.sh` → reviewer (0008) → developer picks fixes → commit |
| **high** | auth, payments, schema/migrations, manifest permissions, crypto/secrets, signing/release config, R8 rules, major dependency upgrades, backend access policies, deleting user data | as medium, plus: plan approved before coding; reviewer adds a security focus; each finding decided individually (no "fix all") |

**High-risk path patterns** come from three places:

- **core:** `.github/workflows/**`, `.claude/settings.json`, dependency catalogs (`gradle/libs.versions.toml`, `package.json`)
- **stack modules:** declared in `module.yaml` under `risk.high` (Android: `**/AndroidManifest.xml`, `**/database/**`, migrations, `proguard-rules.pro`, signing config)
- **integrations:** added by `/add <integration>` (e.g. `supabase/migrations/**`, policy files)

The developer can always override a tier ("treat as low"); the override is logged in `docs/progress.md`. Tiers decide how many stops the flow makes; they never block work.

## Why

- Risk-tiered oversight lets safe changes move fast and puts extra checks where mistakes are expensive (research §10.4, §10.5).
- Computing the tier from paths is deterministic, so a mislabelled spec can't skip the extra stop.
