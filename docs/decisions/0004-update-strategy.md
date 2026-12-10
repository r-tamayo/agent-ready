# 0004. How generated projects get harness updates

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question C11 (decided early because it shapes the layout)

## Decision

A generated project contains two kinds of harness parts, updated differently.

| Kind | What | Where it lives | How it updates |
|---|---|---|---|
| **Shared** | workflow skills (`/feature`, `/retro`, `/harness-update`, …), reviewer agent, non-safety hooks | the plugin, in this repo | **Automatically.** Auto-update turned on for the `agent-ready` marketplace (it is off by default for third-party marketplaces). Releases bump `version` in each `plugin.json`. |
| **Owned** | AGENTS.md, `docs/`, `scripts/check.sh`, CI, path rules, **safety hooks** and the permission deny-list | copied into the project | **Optional, per project.** `/harness-update` reads `.harness/harness.yaml` (modules + versions applied + answers), diffs against the current templates, and proposes changes one by one for approval. Never automatic. |

## Why

- Shared parts carry no project-specific content, so one fix should reach every project.
- Owned parts grow with each project; overwriting them would lose edits.
- **Safety hooks are copied, not shared**, so they still work for anyone who clones a project without the plugin, and a bad plugin release cannot turn safety off in every project at once.
- Auto-update is acceptable because there is one author and this repo's CI scaffolds a fresh project per stack before each release.

## Consequences

- Every release must bump `version`, or users will not get the change.
- Plugins must keep working with older copied files (a project may skip `/harness-update` for a long time).
- `.harness/harness.yaml` is part of the module contract (question C9).
