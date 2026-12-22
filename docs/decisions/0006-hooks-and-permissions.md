# 0006. v1 hooks and permission rules

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B6

## Decision

Everything here is copied into each project's committed `.claude/settings.json` (safety stays with the project, see 0003). Stack and backend modules may add entries; they never remove core ones.

### Permissions

**Deny**
- Read or edit secrets: `.env*`, `*.keystore`, `*.jks`, `*.p12`, `local.properties`, `supabase/.env*`
- `git push --force`, `git reset --hard`, `git clean -f`, `git commit --no-verify`
- `sudo`; piping a download into a shell (`curl … | sh`, `wget … | sh`)
- Publishing: `npm publish`, Gradle `publish*` tasks

**Ask**
- Edits to the harness's enforcement: `.claude/settings.json`, `scripts/check.sh`, `.github/workflows/**`, `.harness/**`
- `git push`

### Hooks

| Hook | Event | Behavior |
|---|---|---|
| format-on-edit | after Edit/Write | runs `scripts/format.sh <file>` (the stack module provides it); never blocks |
| stop-until-green | Stop | runs `scripts/check.sh --fast`; on failure, blocks stopping and returns the output to the agent |

stop-until-green guards: runs only if code changed since the last green run; allows at most one retry per stop (uses the hook's "already active" flag) so it cannot loop; CI still runs the full `check.sh`.

### Not in v1

- A protect-paths hook. Permission rules cover it; add a hook only if the agent is seen writing protected files through the shell.

## Why

- Rules that must always hold are enforced by the harness, not written as prose (research §2, §4.4). The set stays small.
- "Ask" on the enforcement files stops the agent from weakening its own checks without blocking legitimate changes.
- Formatting after each edit removes a whole class of noise; stop-until-green gives the agent a check it runs itself (§4.5).

## Open

- `check.sh --fast` must stay fast. If it takes over ~1 minute on Android, shrink it or move stop-until-green to CI only. Measured on the small trial app (2026-12-22, 10-core Mac, Gradle already running): 3 to 6 seconds. Measure again on a real app.
- Exact permission-rule and hook syntax is checked against the Claude Code docs at build time.
