# 0007. Feature tracking: specs, not features.json

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B7

## Decision

agent-ready is built for one developer working in **sessions at the computer**: one feature per session, taken from spec to a verified commit. It does not set up unattended or overnight multi-feature runs.

So there is no `features.json`. Features are tracked in the specs from 0005:

- Each spec ends with an **acceptance checklist**: what must work, written as a user would check it. The agent ticks an item only with evidence (command output, test result or screenshot), logged in `docs/progress.md`.
- `docs/specs/index.md` lists every spec and its `status`. The `/feature` skill keeps it current, so "what's done and what's next" is one file read.

## Why

- Anthropic's `features.json` protects a long unattended run from the agent rewriting its own feature list. Without unattended runs, that protection isn't needed.
- A second list would duplicate the spec checklists and drift from them.
- One feature per session keeps changes small; larger changes correlate with lower delivery stability (DORA 2025, research §10.2), and checks for *behaviour* are not reliable enough yet to trust a long run on its own (§2).
