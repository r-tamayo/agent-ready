# 0001. Name, home and v1 scope

- **Status:** Accepted (2026-12-10)
- **Answers:** section 12, questions A1 and A3 (stacks)

## Decision

- **Name:** `agent-ready`. Tagline: "New projects, agent-ready from the first commit."
- **Home:** its own public GitHub repo, `r-tamayo/agent-ready`, separate from any product project.
- **v1 scope:** the core, then the Android module, then the Supabase backend module. KMP, Svelte, React and others come later, one at a time, each driven by a real project.

## Why

- The name says what the tool does without explaining it.
- Public works as a portfolio piece and lets a marketplace be added with `owner/repo` and no authentication.
- One stack at a time, driven by real use, keeps the harness grown from real failures instead of written up front (research §4.12).

## Consequences

- Nothing private (client names, secrets, notes about private projects) goes in this repo.
