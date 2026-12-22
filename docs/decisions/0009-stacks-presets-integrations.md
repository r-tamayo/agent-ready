# 0009. Stacks, presets and integrations

- **Status:** Accepted (2026-12-12)
- **Answers:** section 12, question C9 (module shape); refines the `/new-project` flow in research §11.3

## Decision

### Stacks: one flat list

`/new-project` first asks for the stack from a single list: Android, KMP, Svelte, React (Vite), Next.js, React Native (Expo), Flutter, Python… No "platform, then framework" step. Each entry is its own module and maps to **one official scaffolder**; when one name covers two scaffolders, it becomes two entries.

### Capabilities: fixed, choice, optional

Each stack module lists its building blocks:

| Tier | Meaning | Asked? |
|---|---|---|
| **fixed** | one modern answer nobody reasonably changes (e.g. Kotlin, Gradle KTS, Compose) | never, in any mode |
| **choice** | good options with real trade-offs | step-by-step mode only |
| **optional** | only if the app needs it; "none" is an answer | step-by-step mode only |

Each option is a small folder (`options/<name>/`) with its AGENTS.md lines, path rules, failure modes, official doc links and wiring checks. Options can be shared by several stacks (e.g. Ktor in Android and KMP).

### Presets: recommended or step-by-step

After the stack, one question: **Recommended** (a saved set of answers; only name and ids are asked) or **Step-by-step** (warned as longer; asks every choice and optional capability). Presets live in `module.yaml` under `presets:`, so more can be added later.

### Integrations: added later, by command

Anything that needs an **external account or keys** (backend, auth, crash reporting, analytics, push, payments) is not a setup question. It is added on demand with `/add <integration>` (e.g. `/add backend`), which asks which provider, wires a minimal connection and offers an optional test query.

**Keys never go through the chat.** The integration's official CLI or MCP server fetches public values (project URL, publishable key) where it can; true secrets go into placeholder files that the developer fills in (the agent cannot read them, see 0006).

### Scaffolding: official tools first, non-interactive

- The interview collects answers (in Claude Code as multiple-choice questions) and maps them to the official CLI's **flags**, run non-interactively. Agents can't reliably drive interactive prompts.
- Whatever an official tool can add (e.g. `sv add drizzle`), it adds.
- Whatever no official tool adds is written by the agent in a **foundation step**: `/new-project` writes `docs/specs/foundation.md` from the answers, and the agent implements it like any feature (checks, reviewer, own commit). The spec has a common frame plus one step from the module and one from each chosen option (their `foundation.md`), each with its own acceptance items. It is written once and never regenerated, since the agent ticks it off. Scripts never write app code; this repo holds knowledge and checks, not code templates that rot.

Commits of a new project: official scaffold → harness → foundation → first feature.

## Why

- Each stack has its own scaffolder, checks, skills and failure modes; one module per stack avoids a mega-module full of branches.
- A redundant question costs every user time; the fixed tier skips questions nobody answers differently.
- Integrations need manual account work and keys; doing them later keeps project creation fast and offline-friendly.
- Official tools are deterministic and kept current by their vendors (research §11.3, "wrap, don't replace").

## Consequences

`module.yaml` gains `capabilities:`, `options/`, `presets:`, `integrations:` and an answers-to-flags mapping for `scaffold`. `.harness/harness.yaml` records the chosen preset and options. This repo's CI tests the recommended preset plus each option once, not every combination.
