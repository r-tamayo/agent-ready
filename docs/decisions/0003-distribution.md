# 0003. Distribute as a Claude Code plugin marketplace

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question A3 (how the generator is run)

## Decision

This repo is a Claude Code plugin marketplace (`.claude-plugin/marketplace.json` at the root) that also holds the plugins under `plugins/` (relative `./plugins/<name>` sources).

- **Install once per machine:** `/plugin marketplace add r-tamayo/agent-ready`, then `/plugin install core@agent-ready`. `/core:new-project` then works from any folder.
- **Develop locally:** while working on this repo, add it as a local marketplace (`/plugin marketplace add ./`) to test changes before pushing.
- **Generated projects** list the marketplace and plugins in their committed `.claude/settings.json` (`extraKnownMarketplaces`, `enabledPlugins`), so Claude Code knows what they expect. Each clone still needs one `claude plugin install … --scope project`.
- **Other agents** use the same skill folders through `npx skills` (see [0002](0002-agent-scope.md)).

## Why

Publishing is free: a public GitHub repo, no registry or signup. A plugin bundles skills, agents, hooks and MCP config in one install, and it is what lets shared parts update centrally ([0004](0004-update-strategy.md)).

## Checked against

Claude Code docs, plugin-marketplaces and discover-plugins pages, read 2026-12-10. Re-check commands before building.
