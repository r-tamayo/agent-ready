# 0004. AGENTS.md template for generated projects

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B4

## Decision

Every generated project gets an `AGENTS.md` with these sections, in this order:

| Section | Content | Written by |
|---|---|---|
| `# <Project name>` | 2–3 lines: what the app does, for whom, stack and backend | `/new-project` interview |
| `## Commands` | build, run, `./scripts/check.sh`, single test, e2e | core + modules |
| `## Map` | where things are: `docs/index.md`, `ARCHITECTURE.md`, specs, decisions, progress | core |
| `## Workflow` | session start (read progress + git log, run check), one feature at a time, spec before code, evidence over claims | core |
| `## Boundaries` | **Never** and **Ask first** lists | core + modules |
| `## Conventions` | naming, non-obvious stack rules | modules |
| `## Gotchas` | corrections made twice; starts empty | the project only |

- **Length:** target 100 lines, hard cap 150, enforced by a CI check.
- **Budget:** core ≈ 40 lines; each module fragment ≤ 25 lines.
- **Merging:** the core template has one slot per section (`<!-- agent-ready:slot <section> -->`). Each module's lines for that section go right after the slot, between `<!-- agent-ready:<module>:<section>:begin -->` and `end` markers, so `/harness-update` can tell template lines from project edits. Text outside markers is never touched by tooling.
- **CLAUDE.md** is `@AGENTS.md` plus Claude-only notes (usually none).

## Why

- A short map that points into `docs/` beats one large file (research §4.1; OpenAI settled on ~100 lines).
- Only what the agent can't find by reading the code (§4.2). Gotchas grow from real failures (§4.12).
- A hard cap checked by CI is a sensor against instruction bloat (§10.3).
