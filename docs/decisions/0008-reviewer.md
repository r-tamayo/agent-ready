# 0008. Reviewer: read-only subagent in /feature

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, question B8

## Decision

- The core plugin ships a **`reviewer` subagent** with read-only tools (read and search; no edit, no shell).
- **Fresh context:** it receives only the spec and the diff, never the builder's reasoning.
- **When:** `/feature` runs it automatically after `check.sh` passes and before the commit.
- **Checks:** correctness bugs; each acceptance-checklist item actually met; the stack's `failure_modes`; security; missing tests.
- **Skips:** style (formatter and linter cover it).
- **Output:** at most ~10 findings, each with `file:line`, why it matters and a confidence level, written to `.agent/scratch/review-<feature>.md`.
- **After:** the developer picks which findings to fix (or all); the main agent fixes them and re-runs `check.sh`; then commit.
- **Portability:** the review instructions live in one file that is also the `/review` skill, so other agents can run it in a fresh session (0001).

## Not used

- Claude Code's built-in `/code-review` as the default: not tuned to the spec or the stack's failure modes. It remains available.
- A separate session: more steps, and a subagent already starts with fresh context.

## Why

- Agents grade their own work too generously; a separate, tuned reviewer catches real bugs (research §3, §4.6).
- Telling the reviewer to skip style keeps findings useful (§4.6).
- Writing findings to a file instead of the chat follows "subagents write results to files" (§5, principle 5).
