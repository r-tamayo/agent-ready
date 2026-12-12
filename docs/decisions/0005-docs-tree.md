# 0005. Starting docs tree for generated projects

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B5

## Decision

Generated projects start with only this:

```
AGENTS.md / CLAUDE.md          see 0004
ARCHITECTURE.md                modules, layers, allowed dependency directions; seeded by the stack module
docs/
  index.md                     table of contents for docs/
  specs/<feature>.md           one per feature; plan = checklist at the bottom
  decisions/NNNN-<title>.md    the project's own ADRs
  progress.md                  hand-off log, newest entry on top
.agent/scratch/                gitignored: big logs and tool output
```

- **Specs carry their plan.** Each spec has a header `status: draft | approved | in-progress | done` and ends with a checklist plan. There is no `docs/plans/` folder; add one later only if specs prove too small for plans.
- **Docs check.** `check.sh` (and so CI) fails on a broken relative link in `docs/`, `AGENTS.md` or `ARCHITECTURE.md`, or on a file in `docs/` that isn't reachable by links from `docs/index.md` (directly or through a folder `index.md`).

## Why

- Folders that nobody uses are noise, and unmaintained Markdown misleads later agents (research §10.3, "documentation sprawl").
- One file per feature keeps the spec and its plan from drifting apart.
- The docs check is a sensor that keeps the tree maintained like code (§5, principle 8).
