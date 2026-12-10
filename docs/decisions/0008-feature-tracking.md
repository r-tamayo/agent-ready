# 0008. Feature tracking: specs, not features.json

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B7

## Decision

No `features.json`. Features are tracked in the specs from 0005:

- Each spec ends with an **acceptance checklist**: what must work, written as a user would check it. The agent ticks an item only with evidence (command output, test result or screenshot), logged in `docs/progress.md`.
- `docs/specs/index.md` lists every spec and its `status`. The `/feature` skill keeps it current, so "what's done and what's next" is one file read.

## Why

- Anthropic's `features.json` protects a long unattended run from the agent rewriting its own feature list. 0007 rules out unattended runs, so that protection isn't needed.
- A second list would duplicate the spec checklists and drift from them.
- Acceptance checklists keep "done" tied to evidence you can check (0007, commitment 5).
