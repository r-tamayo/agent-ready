# 0014. Measurement from git history

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question D14

## Decision

No manual logging. Metrics are computed from git history, spec headers, review files and `docs/progress.md`.

**Commit convention:** Conventional Commits with the spec name as scope (`feat(login): …`, `fix(login): …`). `/feature` writes these messages.

| Metric | Computed from | Signals |
|---|---|---|
| Cycle time | spec `status: approved` → last `feat(<spec>)` commit | time from decision to done |
| Escaped bugs | `fix(<spec>)` commits after the spec is `done` | what checks and reviewer missed |
| Rework | lines of a feature changed again within 14 days | work not right the first time |
| Reviewer hit rate | accepted ÷ reported findings in `.agent/scratch/review-*.md` | whether the reviewer earns its cost |
| Stop-hook retries | entries in `docs/progress.md` | broken work handed back |

`/retro` prints these as a short table on demand and proposes harness changes from them (e.g. a new check where escaped bugs cluster). It keeps no metrics file.

**Not measured:** lines of code, % of code written by AI, tokens.

## Why

- Outcomes over throughput: AI raises throughput but can lower stability (DORA 2025), and output counts are misleading (Thoughtworks Radar, Caution) (research §10.2–10.3).
- Zero logging effort keeps the workflow streamlined; git already holds the data.
- Feeding `/retro` closes the loop: rules and checks grow from real failures (§4.12, §10.4).
