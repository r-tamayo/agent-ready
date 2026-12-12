# 0015. Testing the harness

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question E15

## Decision

| Layer | Checks | Runs | Where |
|---|---|---|---|
| 1. Unit tests | TypeScript scripts: fragment merge, settings merge, risk tiers, `harness.yaml` | every push | CI |
| 2. Static checks | `module.yaml` schema, `claude plugin validate`, skill frontmatter, line budgets (fragment ≤ 25, AGENTS.md ≤ 150), docs links | every push | CI |
| 3. Fixture scaffolds | deterministic part of `/new-project` with the recommended answers: official scaffold → harness → skills; then the generated project's `check.sh`, docs check and AGENTS.md budget must pass | weekly, and on PRs touching a module | CI |
| 4. Golden-task eval | `/new-project` recommended incl. foundation step, then 3–5 standard features, each passing `check.sh` + the e2e flow | before a release and after a new model | manual (uses API) |

- Fixtures live in `tests/fixtures/<stack>/answers.yaml` (saved interview answers) and drive layers 3 and 4.
- Golden tasks live in `tests/golden/<stack>/` as specs with acceptance checklists, the same format generated projects use (0005, 0007).

## Why

- Layers 1–3 are deterministic and free on public GitHub repos, so they run automatically. The weekly scaffold catches template rot when an official tool changes (research §11.4).
- Only an eval shows whether a harness change or a new model makes the agent better or worse; run each task more than once and change one thing at a time (§3).
