# agent-ready

Creates a project from scratch with the official tools for its stack and layers on an AI harness made for that stack. This repo is a Claude Code plugin marketplace: a `core` plugin plus one module per stack (Android first). Built for a single developer working in supervised sessions.

## Commands

- `npm ci`: install once (Node ≥ 22.18; `.node-version` says 24).
- `./scripts/check.sh`: **the one check** (typecheck, unit tests, docs check). Run it before saying a task is done; CI runs the same.
- `node --test scripts/src/<name>.test.ts`: run one test file.
- `node scripts/src/docs-check.ts`: links, docs reachability, AGENTS.md budget.
- `npm run build`: bundles scripts into `plugins/core/dist/` (commit the result; CI fails on stale bundles).

## Map

- `docs/index.md`: start here for docs.
- `docs/decisions/`: ADRs. **Read the relevant ADR before changing how something works.** 0009 (stacks, presets, integrations) and 0004–0006 (what generated projects get) shape most code.
- `docs/research/ai-harness.md`: background evidence; don't edit, cite it.
- `scripts/src/`: TypeScript scripts, the deterministic "hands" (ADR 0011). Tests sit next to the source as `*.test.ts`.
- `.claude-plugin/marketplace.json`: lists the plugins. `plugins/core/`: manifest, `agents/reviewer.md`, `dist/` bundles, `gitignore-entries`, and `templates/` (files copied into generated projects, with `agent-ready:slot` markers where modules add lines). `plugins/stack-*`: one per stack, described by its `module.yaml` (`stack-android` in progress).

## Workflow

- One milestone or feature at a time; end with `./scripts/check.sh` passing and a commit.
- A change to how the harness works gets an ADR: next number in `docs/decisions/`, added to its `index.md`. ADRs cover core workings only, never naming, licensing or repo housekeeping.
- Version-specific facts (CLI flags, template contents, skill names, Claude Code features) change fast: check them in the official docs or by running the tool, and note the date checked.
- Commits: Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`), with the Co-Authored-By trailer.

## Boundaries

**Never**
- Install or recommend community skills or MCP servers; only official vendor ones, pinned (ADR 0012).
- Add code templates for app code; scaffolders and the foundation step write app code (ADR 0009).
- Make tooling change a generated project's owned files without showing a diff (ADR 0003).
- Add teaching or learning features; they are out of scope.

**Ask first**
- New npm dependencies (everything is bundled into the plugin; keep it small).
- Changes to `.claude/settings.json` and `.github/workflows/`.

## Conventions

- TypeScript is run directly by Node: erasable syntax only (no `enum`, `namespace`, parameter properties), relative imports end in `.ts`, tests use `node:test` and `node:assert/strict`.
- Script output is read by agents: every error says what is wrong and how to fix it (`error: <file>:<line>: <problem>. Fix: <action>.`).
- Docs: one topic per file, plain short sentences, every file under `docs/` reachable from `docs/index.md`.

## Gotchas

<!-- Add a line here when the same correction has been needed twice. -->
