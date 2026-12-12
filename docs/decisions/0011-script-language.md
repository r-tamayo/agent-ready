# 0011. Deterministic scripts in TypeScript on Node

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question C10

## Decision

- The scripts that do exact, repeatable work (requirement checks, running scaffolders, merging fragments and settings, writing `.harness/harness.yaml`, `/harness-update` diffs) are written in **TypeScript** and run on **Node ≥ 22**.
- Source lives in `scripts/src/`; tests use Node's built-in test runner. Node runs `.ts` directly in development, so there is no build step to work on them.
- Plugins are installed without `npm install`, so CI **bundles** each entry point into one dependency-free `.js` file inside the plugin. Users need only Node.
- Module manifests stay **YAML** (`module.yaml`); the parser is part of the bundle.
- Per-project scripts (`scripts/check.sh`, `scripts/format.sh`) stay plain shell: they only call the stack's own tools.

## Why

- Node is already required by most stacks (Svelte, React, Expo) and by `npx skills` for other agents (0001).
- JSON is native; TypeScript types make the module contract checkable.
- It leaves room for a standalone `npx agent-ready` interview later, usable without an AI.

## Not chosen

- **Python:** macOS ships 3.9; TOML needs 3.11 and YAML needs a package, so it doesn't avoid installs.
- **Shell + jq/yq:** fragile for merging and hard to test.
- **Copier:** adds its own prompts and templating, duplicating the interview and the update strategy in 0003.
