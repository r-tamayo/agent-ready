# 0001. Claude Code first, portable where it's free

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question A2

## Decision

Claude Code gets full support. Other agents (Codex, Cursor, Copilot, Gemini) are supported where it costs little:

| Piece | Claude Code | Other agents |
|---|---|---|
| `AGENTS.md` as the single source; `CLAUDE.md` imports it with `@AGENTS.md` | yes | yes (read natively, or by config) |
| Skills as plain `SKILL.md` folders + scripts | yes, through the plugin | yes, through `npx skills add r-tamayo/agent-ready` |
| `scripts/` (apply-module, check.sh) and CI | yes | yes (plain shell) |
| Hooks, permission deny-list, plugin updates, reviewer subagent | yes | no; CI and `check.sh` are their safety net |

## Rules this creates

- Skills must not depend on Claude-only features to do their main job. Deterministic work lives in scripts that any agent can run.
- Claude-only extras (hooks, subagents, settings) are additions, never the only place a rule is enforced: anything that must hold is also checked by `check.sh` or CI.

## Why

AGENTS.md is the open format most agents read, and Agent Skills is an open standard, so the portable layer is almost free. Hooks and permissions have no common format, so those stay Claude-only.
