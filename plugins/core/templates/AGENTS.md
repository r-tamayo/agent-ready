# {{project_name}}

{{description}}

Stack: {{stack_label}}. Harness by [agent-ready](https://github.com/r-tamayo/agent-ready); what was applied is in `.harness/harness.yaml`.

## Commands

- `./scripts/check.sh`: **the one check**. Run it before saying a task is done; CI runs the same. `--fast` runs the quick subset.
<!-- agent-ready:slot commands -->

## Map

- `ARCHITECTURE.md`: modules, layers and allowed dependency directions.
- `docs/index.md`: all docs. `docs/specs/`: one spec per feature (status, acceptance checklist, plan). `docs/decisions/`: this project's ADRs. `docs/progress.md`: hand-off log, newest first.
- `.agent/scratch/`: gitignored. Write large logs and tool output here and grep them instead of pasting.
<!-- agent-ready:slot map -->

## Workflow

- Start of session: read the top entry of `docs/progress.md` and `git log --oneline -10`, then run `./scripts/check.sh`.
- One feature per session, from a spec with `status: approved` (`/feature`). No feature code for a spec that isn't approved.
- Done means evidence: tick an acceptance item only with command output, a test result or a screenshot, noted in `docs/progress.md`.
- Commits: Conventional Commits with the spec name as scope, e.g. `feat(login): add email validation`.
- End of session: add a `docs/progress.md` entry (what changed, what's next, what's broken).

## Boundaries

**Never**
- Read or write secrets (`.env*`, keystores). Ask the developer to fill them in.
- Force-push, `reset --hard`, `--no-verify`, or weaken `.claude/settings.json`, `scripts/check.sh` or CI to get a check to pass.
<!-- agent-ready:slot never -->

**Ask first**
- Database schema or migrations, auth, dependency upgrades, anything that deletes user data.
<!-- agent-ready:slot ask-first -->

## Conventions

<!-- agent-ready:slot conventions -->

## Gotchas

<!-- Add a line here when the same correction has been needed twice. -->
