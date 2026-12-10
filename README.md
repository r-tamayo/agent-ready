# agent-ready

New projects, agent-ready from the first commit.

`agent-ready` creates a project from scratch with the official tools for its stack (Android, KMP, Svelte, React, …) and layers on an AI harness made for that stack: AGENTS.md, a `docs/` tree, skills, hooks, a single check script and CI. Every project follows the same core rules.

It is built for **one developer** working in supervised sessions: you own the spec, the agent builds one feature at a time, and you understand every change before it is committed. See [ADR 0007](docs/decisions/0007-solo-developer-understanding-first.md).

> **Status:** early design. Decisions are being recorded in [`docs/decisions/`](docs/decisions/index.md). The research behind them is in [`docs/research/ai-harness.md`](docs/research/ai-harness.md).

## Planned usage (Claude Code)

```
/plugin marketplace add r-tamayo/agent-ready
/plugin install core@agent-ready
/core:new-project
```

Other agents (Codex, Cursor, Gemini, …) can use the skills through the open Agent Skills format (`npx skills add r-tamayo/agent-ready`) and the generated `AGENTS.md`. See [ADR 0001](docs/decisions/0001-agent-scope.md).

## License

[MIT](LICENSE). Files that agent-ready writes into a generated project (templates, AGENTS.md, docs, scripts, CI) belong to that project: use them under whatever license the project chooses, with no attribution required.
