# 0016. Pruning on triggers

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question E16

## Decision

**Rule:** delete guides (rules, AGENTS.md lines, skills) freely; keep sensors (tests, lint, hooks, reviewer). A sensor goes only if it never catches anything and costs time.

Pruning happens on triggers, not on a calendar:

| Trigger | Scope | Action |
|---|---|---|
| New model generation | this repo | run the golden-task eval (0015) as baseline; remove guides one at a time and re-run; keep removals that don't lower the score |
| AGENTS.md reaches 120 of 150 lines | each project | the docs check warns; `/retro` proposes what to cut or move to a path rule or skill |
| `/retro` | each project | flags Gotchas for mistakes not seen in a long time and path rules for folders that no longer exist |
| Module release | this repo | re-read changed upstream skills; drop skills the preset no longer uses |

Nothing is deleted automatically; every pruning is proposed and approved.

## Why

- Each new model makes some harness parts unnecessary, while sensors keep their value; "the harness moves rather than shrinks" (research §10.4).
- Instruction bloat is a known failure mode (§10.3); a line budget with an early warning stops it before the cap.
- Triggers tie pruning to the moments things actually change, with no recurring ceremony.
