# AI harness: research and build guide

> **For the next Claude session: read this first.** This document is the starting brief for a new repository: a reusable, stack-aware **AI harness** (AGENTS.md/CLAUDE.md, docs structure, skills, hooks, check scripts, CI, and modules per stack and backend) that can be added to any new or existing project. Sections 1–10 are the research the design is based on. Section 11 is the proposed architecture. Section 12 is the list of open decisions. **Use it as a step-by-step guide:** work through section 12 in order with the user, one decision at a time. Record each answer as an ADR in `docs/decisions/`, then build the repo from those decisions, starting with the core plugin and one stack module. Treat the research as the evidence base, but re-check version-specific facts (CLI commands, skill names, Claude Code features) against official docs before relying on them, since tools change fast. The user creates the repo folder; you build inside it.

> Research written 2026-12-08 to 2026-12-09 from web searches on those days. Main sources were read in full: Anthropic engineering posts, claude.com articles, OpenAI's harness post, Böckeler on martinfowler.com, the Claude Code docs, Thoughtworks Radar vol 35, DORA 2025, METR, and Anthropic's skills RCT. Everything else is labelled *secondary* or *unverified*.

---

## 1. Short answer

- **"Harness" is a real, current term.** It means *everything around the model*: instructions, tools, permissions, checks, feedback loops, and memory files. LangChain's shorthand, quoted by Böckeler, is "Agent = Model + Harness". The part **you** build around a coding agent is the *outer harness*.
- **Your friend's description is accurate.** A harness does two jobs. It **steers** the agent before it acts (guides) and it **checks** the agent's output after it acts (sensors: tests, linters, CI, e2e).
- **The "Anthropic says single agent" claim is half right.** See section 3. In Oct 2026 Anthropic recommended **defaulting to one main agent loop that loads skills and tools on demand**, instead of an org chart of subagents. It did **not** say multi-agent is never useful. Anthropic still recommends separate agents for **independent verification**, **parallel work with throwaway context**, and **context isolation**. Its own long-running-app harness uses a separate evaluator agent.
- **"A folder structure instead of many subagents" is mostly true.** See section 5. Anthropic treats the file system as the agent's main context, and specialist subagents get folded into **skills, which are folders**. But no source compares folders with subagents directly, and subagents are still the right tool for review and isolation.
- **Is a harness *the* way? Yes as the control layer, but not alone.** See section 10. Every trusted source (Anthropic, OpenAI, Thoughtworks, DORA) treats guides + sensors + sandbox as needed. The best setup is a **layered mix**: foundations, harness, a light spec-first workflow, risk-tiered review, and your own judgment. Productivity evidence is still weak (METR), and AI amplifies whatever team and process you already have (DORA).
- **Stack-aware and from-scratch: possible, and partly done by others.** See section 11. Design: one **core** plugin plus **modules** per stack and backend (Android, KMP, Svelte, React, Expo, Supabase…), delivered as a Claude Code plugin marketplace. Modules **wrap the official scaffolders and official skills** instead of copying them. Open decisions are in section 12.
- **Plug-and-play is possible in part.** The *structure* (files, hooks, check scripts, CI, workflow) is reusable. The *content* (commands, architecture, rules) has to be written per project, and it should grow from real agent failures, not be written all up front.

---

## 2. What a harness is: the model everyone now uses

**Böckeler (Thoughtworks, martinfowler.com, Apr 2026)** has the cleanest framework:

| | Computational (deterministic, fast) | Inferential (LLM judgment) |
|---|---|---|
| **Guides** (feedforward: before the agent acts) | codemods, templates, scaffolds | AGENTS.md / CLAUDE.md, skills, specs |
| **Sensors** (feedback: after it acts) | tests, linters, type checker, architecture tests, CI | AI code review, LLM-as-judge |

- Guides only means **rules nobody checks**. Sensors only means an agent that **repeats the same mistakes**. You need both.
- Error messages written for the agent (a lint failure that says *how* to fix it) are "a positive kind of prompt injection".
- **"Keep quality left":** cheap checks run before commit (lint, fast tests), expensive ones after integration (mutation testing, broad review). Some sensors run continuously (dead code, dependencies, drift).
- **Maturity differs by area:** the *maintainability* harness (style, complexity, duplication) is easy today. The *architecture* harness (fitness functions, layer tests) is doable. The **behaviour** harness (does it do the right thing?) is **"not good enough yet"**. That is where your review and tests still matter most.
- **The human's job is to steer by improving the harness.** When a problem repeats, add a guide or a sensor.

**Claude Code docs** draw the same line as **probabilistic vs deterministic**. CLAUDE.md, rules and skills are *requests* the model may follow. Hooks, permission `deny` rules and managed settings are *enforced* by the harness. The rule of thumb: **if it must always happen, it's a hook, not a sentence in CLAUDE.md.**

---

## 3. Claim check: "Anthropic says one agent, not orchestrators and subagents"

SIFT on the claim. The secondary sources (blogs titled "Anthropic says it's time to stop using subagents") **overstate** it. The primary source:

**claude.com, "Building agents: When to fold subagents into your main agent loop" (Diane Sarkis, 2026-10-22)**
- In Anthropic's enterprise deployments, **one main loop with skills** "frequently outperformed" both one giant prompt and subagent designs on quality, often at lower cost and latency. In one customer case it ran about 2× faster. This is reported as a pattern, not a law, and the page gives no published benchmark.
- What goes wrong with org-chart agents: lost context at hand-offs (a "telephone game"), subagent sprawl, a "Frankenprompt" of conflicting rules, latency.
- **Keep subagents when:** a single loop measurably degrades from context bloat; tasks run **in parallel** with fresh, disposable context; the agent struggles to pick tools; and for **verification** and **permission isolation**.
- **Split by context, not by job title.** A subagent should need little from the rest of the system and return a compact result.
- Method: build a small eval (even 10 golden examples), change **one thing at a time**, run each task more than once.

**Anthropic, "Harness design for long-running application development" (2026-03-24)** goes the other way for hard tasks. It uses planner + generator + **evaluator**. The reasons: agents **grade their own work too generously**, and a separate, tuned evaluator catches real bugs. The evaluator is worth it only "when the task sits beyond what the current model does reliably solo". With Opus 4.6 they removed sprints and kept the planner and evaluator. Cost: a solo run took 20 min for $9 and had a broken core feature. The harness run took 6 h for $200 and worked.

**Anthropic, "Effective harnesses for long-running agents" (2025-11-26):** one agent, two prompts (initializer, then coding). It explicitly says it's still "unclear" whether a general agent or specialized agents do better.

**Conclusion (high confidence):** for **your daily work in Claude Code**, use **one main session** with good project files, skills and hooks. Use **subagents only for (a) independent review, (b) noisy searches you don't want in your context, and (c) truly parallel, independent work**. Don't build a "PM agent → architect agent → dev agent → QA agent" pipeline. Re-test this with each new model, since both Anthropic posts say the right harness changes as models improve.

---

## 4. Best practices that the sources agree on

1. **A short root instruction file that works as a map.** OpenAI: one big AGENTS.md "failed in predictable ways", so they switched to **~100 lines pointing into `docs/`**. Claude Code docs: **under 200 lines** per CLAUDE.md, owned by someone and reviewed like code.
2. **Only write what the agent can't find.** The test from the Claude Code docs: "Could it find this by reading the code? Would it actually go look?" If both answers are yes, leave it out. Include **commands** (build/test/lint), **non-obvious decisions**, **misleading patterns**, and **corrections you've made twice**. Leave out generic advice ("write clean code").
3. **Progressive disclosure.** Always-loaded facts go in CLAUDE.md. Procedures go in **skills**, which load only when used. Area-specific rules go in **path-scoped rules** (`.claude/rules/` with `paths:`) or a subfolder CLAUDE.md. Reference material goes in `docs/`, linked from the map.
4. **Hard rules become hooks and permissions, not prose.** Examples: format after every edit (PostToolUse); block edits to protected paths (PreToolUse, exit 2); don't let the agent stop until checks pass (Stop hook); `deny` rules for dangerous commands. Keep the enforced set small.
5. **Give the agent a check it can run itself.** One command that returns pass/fail (lint + types + unit tests). Ask for **evidence** (command output, screenshots), not "tests pass". Anthropic found agents marked features done after unit tests or curl until they were made to **test end-to-end as a user would** (browser automation).
6. **Separate builder and reviewer.** Self-review is lenient. Use a fresh session or a read-only reviewer subagent (`tools: Read, Grep, Glob`). Tell the reviewer to "skip style", or it will always find something.
7. **Session hand-off files.** Anthropic's long-running harness uses a **progress log** + **feature list as JSON** (the agent may only flip `passes`, because models overwrite JSON less often than Markdown) + **`init.sh`** + **git commits** with clear messages. Each session starts the same way: read progress, read `git log`, run the app, run a smoke test, *then* start new work. Each session ends with a clean, committable state.
8. **One feature at a time.** One-shotting big features ran out of context and left half-built, undocumented work.
9. **Spec before code for anything unclear.** Have the agent interview you, write `SPEC.md`, then build in a **fresh session**. Anthropic's planner was told to stay at product level, because detailed technical errors in a spec cascade.
10. **Architecture is enforced mechanically.** OpenAI checked fixed layers and dependency directions with custom linters and structural tests whose messages tell the agent how to fix the problem. Böckeler names ArchUnit-style tests and fitness functions. Strong types and clear module boundaries make a codebase more "harnessable".
11. **Fight entropy continuously.** Agents copy the patterns they see, bad ones included. OpenAI turned "golden principles" into rules and ran recurring cleanup and doc-gardening tasks. Prune stale rules after each major model change.
12. **Grow the harness from failures.** Add a rule or sensor when the agent actually gets something wrong, not in advance. One Claude Code tip: a correction you've made twice goes into CLAUDE.md.
13. **Context hygiene.** `/clear` between unrelated tasks. After two failed corrections, clear and write a better prompt. Watch the first minute of a run and stop it (Esc) if it's going wrong. Use worktrees for parallel sessions.
14. **Cross-tool portability.** **AGENTS.md** is the open format most agents read (Codex, Cursor, Copilot, Gemini, Claude Code). According to the Claude Code docs, recent Claude Code versions read AGENTS.md directly. On older versions, a CLAUDE.md that imports it (`@AGENTS.md`) is the fallback. Keep one source of truth so the files don't drift apart.

---

## 5. Claim check: "a folder structure, Unix-style, instead of many subagents"

**Verdict: mostly true, but the framing is off.** A folder structure doesn't replace subagents one-for-one, because they solve different problems. What the evidence supports is narrower and more useful:

1. **The filesystem is the agent's main context mechanism.** (high confidence, several primary sources)
   - Anthropic, *Building agents with the Claude Agent SDK* (2025-09-29): the file system "represents information that could be pulled into the model's context", and "the folder and file structure of an agent becomes a form of context engineering". It recommends **starting with agentic search** (grep, tail, bash) and adding semantic search/RAG only if needed. Semantic search is faster but "less accurate, more difficult to maintain, and less transparent".
   - Anthropic, *Effective context engineering for AI agents* (2025-09-29): agents should keep **lightweight identifiers** (file paths) and load content **just in time**, instead of pre-loading everything. "Folder hierarchies, naming conventions, and timestamps all provide important signals." Its example is that `tests/test_utils.py` and `src/core_logic/` tell the agent different things before it opens them. It also recommends **structured notes outside the context window** (a NOTES.md or to-do file), and the memory tool is file-based too.
   - LangChain (2025-11-21) argues the same: files as scratch space for large tool output, as plan storage, and as instructions the agent can update. This is argument only, with no numbers.
2. **Specialist knowledge moves into folders (skills) instead of specialist agents.** (high confidence)
   - The Oct 2026 "fold your subagents" article says what replaces a subagent: **domain procedure goes into skills, hard limits go into tools**, and reference knowledge goes behind lookups or skill reference files, not pasted into prompts.
   - A **skill is literally a folder**: `SKILL.md` + reference files + scripts (Anthropic, *Agent Skills*, 2025-10-16). It loads in three levels. Name and description are always loaded, the body loads when relevant, and bundled files load only when needed. That's progressive disclosure through the directory tree. Scripts run without being read into context ("code is better for deterministic operations").
3. **A few general tools + files can beat many special tools.** (medium confidence: a single small study)
   - Vercel (2025-12-22) replaced a text-to-SQL agent's many custom tools with **bash over a folder of YAML/Markdown/JSON**. On 5 queries: 3.5× faster, 4/5 → 5/5 success, 37% fewer tokens. Their own caveat: it "only worked because our semantic layer was already good documentation".
4. **The "Unix" framing** comes mostly from academic and secondary work. The arXiv paper *Everything is Context* (2025-12) proposes a Unix-style "everything is a file" layer for agent context, but has **no evaluation**. It's a good analogy and an unproven architecture.

**What the claim gets wrong (SIFT):**
- **None of the sources compares "folder structure" with "subagents" head to head.** The comparison that does exist (Oct 2026) is *one loop + skills* vs *many subagents*, and skills happen to be folders.
- **Subagents still exist inside a file-based design.** Anthropic's own context-engineering post recommends them for parallel exploration, returning a 1–2k-token summary. LangChain suggests subagents **write findings to files** instead of replying through a chain, which avoids the "telephone game". So files are the *shared memory*; subagents are optional *workers* for isolation and review.
- **A folder structure only helps if its content is good.** Vercel's caveat is the key lesson: a badly named, stale or contradictory tree hurts the agent. That's why OpenAI lints its docs and runs a doc-gardening agent.

### What this means for our harness: the design principles

The harness is mainly **a well-designed directory that the agent navigates**, plus deterministic checks. Subagents are a small add-on. In practice:

| # | Principle | Source | In the template |
|---|---|---|---|
| 1 | **If it's not in the repo, it doesn't exist for the agent.** Slack, Notion and your head are invisible to it. | OpenAI | decisions → `docs/decisions/`, specs → `docs/specs/` |
| 2 | **Load in layers, by when it's needed.** | Claude Code docs, Skills | see the load-tier column in the tree below |
| 3 | **Names and locations are signals.** Predictable, greppable names, one topic per file, an `index.md` in each docs folder. | Context-engineering post | naming rules in AGENTS.md |
| 4 | **Specialists become skills, not agents.** | Fold-subagents article | `.claude/skills/<task>/` |
| 5 | **State lives in files, not in chat.** Plans, progress, feature lists, hand-offs. Subagents write results to files. | Long-running harness posts, LangChain | `docs/plans/`, `docs/progress.md`, `features.json` |
| 6 | **Deterministic steps are scripts, not prose.** | Skills post, Vercel | `scripts/check.sh`, scripts inside skills |
| 7 | **Big outputs go to scratch files, not context.** The agent greps them. | SDK post, LangChain | `.agent/scratch/` (gitignored) |
| 8 | **The tree is maintained like code.** Check links, delete stale files, review changes. | OpenAI, Böckeler | a CI docs check + a recurring doc-gardening task |
| 9 | **Subagents only for isolation:** independent review, noisy search, parallel work. | Fold-subagents article | one read-only `reviewer` agent, nothing else at start |

## 6. A reference structure for a plug-and-play harness (proposal)

This is a synthesis from the sources, not a standard. It uses Claude Code's real file locations. Names under `docs/` follow OpenAI's layout, simplified. The **load tier** shows when each part enters the agent's context. That ordering is the core of the design.

```
                                    LOAD TIER
AGENTS.md                           always     ≤100 lines: purpose, commands, map of docs/, boundaries, naming rules
CLAUDE.md                           always     @AGENTS.md + Claude-only notes
ARCHITECTURE.md                     on demand  modules, layers, allowed dependency directions
docs/
  index.md                          on demand  what's where (the agent's table of contents)
  specs/<feature>.md                on demand  one spec per feature, written before code
  decisions/NNNN-<title>.md         on demand  ADRs: why we chose X
  plans/active/  plans/completed/   on demand  execution plans; move when done
  progress.md                       session start  hand-off log, newest on top
  features.json                     session start  feature list; agent may only flip "passes"
<module>/CLAUDE.md                  on path    rules for one area (loads when files there are read)
.claude/
  settings.json                     enforced   permissions (deny list) + hooks, committed
  rules/*.md (paths: frontmatter)   on path    e.g. "**/ui/**" → Compose rules
  skills/<task>/SKILL.md (+ refs, scripts)  name always, body on use
    feature/                                   spec → plan → implement → verify → PR
    release/                                   disable-model-invocation: true
  agents/reviewer.md                isolated   read-only tools, fresh context, writes findings to a file
  hooks/                            enforced   format-on-edit, protect-paths, stop-until-green
scripts/
  check.sh                          executed   ONE command: lint + types + unit (agent and CI run the same)
  init.sh                           executed   start the app/emulator for e2e
.agent/scratch/                     runtime    gitignored: big logs and tool output to grep, never paste
.github/workflows/ci.yml            enforced   runs check.sh + e2e + docs-link check; required to merge
```

**Generic core (copy into any project):** the structure, the skills/agents/hooks *mechanics*, `check.sh` as an interface, CI calling it, and the workflow. **Per-project content (written by you):** AGENTS.md text, ARCHITECTURE.md, rules, what `check.sh` actually runs.

**For your Android projects** (suggestions, to verify against current docs when building): `./gradlew lint detekt test` in `check.sh`; Konsist or ArchUnit for layer rules; Compose screenshot tests; Maestro for e2e on the emulator. Google's official Android CLI + Android Skills and Expo Skills slot into `.claude/skills/`. **Packaging:** Claude Code **plugins** can bundle skills, agents and hooks so you install one thing instead of copying files. That's worth testing once the template is stable.

---

## 7. Staying in control of what the agent builds

**Anthropic RCT, Jan 2026** (52 mostly junior devs learning the Trio library): the AI group was **not significantly faster** (~23 vs ~25 min) and scored **lower on a quiz** (~50% vs ~65%, p = 0.01). The biggest gap was **debugging**. *How* people used AI mattered most: full delegation and AI-driven debugging scored under 40%, while "generate, then ask questions until you understand it" scored **86%**. Caveats: small groups, one short task, no long-term data.

What this means for a harness:
- **Understand before you merge.** The workflow should make you write or approve the spec and actually review the diff, and should have the agent explain non-obvious changes. Generating code and then asking questions about it was the high-scoring pattern.
- **Form your own debugging hypothesis first**, then use the agent to test it. Debugging was the skill that dropped most.
- **Keep the high-risk areas human-led** (see the risk tiers in section 10.5).

---

## 8. Settled vs open

| Settled (multiple primary sources agree) | Still open |
|---|---|
| Short map-style instruction file + docs/ | Best way to verify *behaviour* (Böckeler: not good enough yet) |
| Deterministic hooks/CI for must-hold rules | When an evaluator agent pays off for normal-size tasks (it depends on the model) |
| A check the agent can run itself; e2e over unit-only | How to measure harness coverage, or tell quiet sensors from weak ones |
| Separate reviewer from builder | Long-term code health of mostly agent-written repos |
| Default to one main loop; subagents for isolation/parallel/review | Versioning shared harness templates across projects (same problem as service templates) |
| Harness components must be re-tested with each new model | |

---

## 9. Where the harness lives

- **Its own repository**, separate from any product project. It's installed into other projects, so it needs its own versions, its own CI (fresh scaffold per stack) and its own decision records.
- **This document** goes in that repo (e.g. `docs/research/ai-harness.md`) as the background for its ADRs.

---

## 10. The big question: is a harness *the* way to work with AI in 2026, and where is this going?

### 10.1 Verdict

**A harness is not one option among rivals. It's the name the field has settled on for the control layer, and the expert sources agree it's needed. But it's only one layer of a mix.** The ideas that look like alternatives ("context engineering", "spec-driven development", "agentic engineering", "multi-agent") are either **parts of a harness** or **layers next to it**. No trusted source points to a different approach that *replaces* it.

What's established vs. promoted, by source:

| Idea | Who backs it | Status at end of 2026 | Relation to a harness |
|---|---|---|---|
| **Context engineering / progressive disclosure** | Anthropic (2025-09), Thoughtworks Radar **Adopt** (Nov 2026) | Mainstream | The *guides* half of the harness |
| **Feedback sensors** (tests, linters, type checks wired into the agent loop) | Böckeler, OpenAI, Radar **Trial** | Mainstream | The *sensors* half |
| **Agent sandboxing** | Radar **Adopt**: "a sensible default for all agents" | Mainstream | The safety floor of the harness |
| **Spec-driven development** (Spec Kit, Kiro, Tessl) | GitHub, AWS; Radar only **Assess** | Promising, not settled | A workflow *inside* the harness. Böckeler (2025-10): spec-*first* is useful, but the tools add heavy ceremony, and the term is "semantically diffused" |
| **One main loop + skills** | Anthropic (2026-10) | Current default | How the harness is organized |
| **Subagents for context** | Radar **Trial**: 2–4 at a time; "hasn't been measured systematically" | Useful, limited | An optional harness part |
| **Agent swarms / teams of coding agents** | Radar: swarms **Caution**, teams **Assess** | Not recommended for normal work | The opposite of the single-loop default |
| **"Agentic engineering"** (Karpathy, 2026) | Secondary reports of a Feb post and an Apr 2026 talk; I didn't read his own words | A label for the *professional discipline*, not a system | The human skill set: design the system, direct the agents, audit the work |
| **Organizational foundations** (platforms, CI, small batches, version control) | DORA 2025, ~5,000 respondents | Strong evidence | The ground the harness stands on |

### 10.2 What the evidence actually says about productivity (read this before believing any hype)

- **DORA 2025** (Google, 2025-09): "AI doesn't fix a team; it amplifies what's already there." AI adoption now correlates with **higher throughput** but **lower delivery stability**, which DORA links to larger changes without controls like automated tests. 30% of respondents have little or no trust in AI code. **Lesson:** the harness's checks are what turn speed into speed *without* breakage.
- **METR** (2025-07): experienced open-source developers were **19% slower** with early-2025 AI while *believing* they were faster. **METR follow-up** (2026-02-24): current tools likely do speed people up, but the measurement is now unreliable. Many developers refuse to work without AI, which biases the sample. METR calls its numbers "only very weak evidence". **Lesson:** nobody has a clean number. Measure your own work (cycle time, rework, bugs) instead of trusting claims.
- **Anthropic skills RCT** (2026-01): see section 7. How you use AI decides whether you still understand what you ship.

### 10.3 What the experts warn against (Radar **Caution**, Nov 2026)

These are the failure modes your system must design against:
- **Agent instruction bloat:** instruction files that grow long, contradictory and stale. Convert rules to hooks and delete rules newer models don't need.
- **AI-driven documentation sprawl:** agents and spec tools pile up unmaintained Markdown that misleads later agents. (This is the risk in section 5's "folder as interface".)
- **Agent skill cognitive surrender:** installing big skill libraries nobody understands.
- **Human-in-the-loop theater:** approval steps where the human can't really judge. **Meat proxy:** forwarding AI output you haven't read.
- **Coding throughput as productivity** (lines, % AI code, tokens). Use DORA metrics and outcomes instead.
- **Coding agent swarms.** **Blanket frontier-model use:** match the model to the task.

### 10.4 Where it's heading (trends with source support)

1. **The harness moves rather than shrinks.** Anthropic (2026-03): each new model makes some parts unnecessary (they removed sprints and context resets), but "the space of interesting harness combinations doesn't shrink as models improve. Instead, it moves." Expect to **delete** guides often and **keep** sensors.
2. **Instructions get thinner, checks get stronger.** Radar: instruction bloat is Caution; feedback sensors, mutation testing (Adopt: a guard against shallow AI tests) and risk-tiered oversight are rising.
3. **Agents run unattended, away from your laptop.** Radar Trial items: managed agent runtimes, unattended overnight builds, risk-tiered human oversight (auto-merge only low-risk changes). These **depend on** a tested harness, specs and sensors. The harness is the precondition for this future.
4. **Harnesses improve themselves.** Radar Trial: a "feedback flywheel" (ask at the end of each session whether a rule should change) and "self-improving harness" (agents propose harness changes from traces, inside bounded experiments). Assess: harness quality evaluation, and an agent "suggestion box".
5. **Harnesses get shared and distributed.** Plugin marketplaces (Trial), enterprise harness (Assess), Agent Skills as an open standard (2025-12). Your personal harness should be a **plugin/template repo**, not copy-paste.
6. **Security becomes part of the harness.** Sandboxing (Adopt), threat modeling (Adopt), toxic-flow analysis (Trial). Skills and MCP servers from strangers are a supply-chain risk.

**Uncertainty (be honest):** "harness engineering" as a *term* may fade. Radar vol 34 noted that SDD and harness terms are used inconsistently. The *substance* (guides + sensors + sandbox + human judgment at the risky points) shows up in every primary source I read, from all three of Anthropic, OpenAI and Thoughtworks. Confidence: **high** that the substance lasts through 2027, **low** on any specific tool or file layout lasting.

### 10.5 So what should *your* system be? A layered mix

```
L5  YOU (agentic engineering)  own the spec, review the diff, understand before merging, own the risky calls
L4  WORKFLOW                    spec-first (light, not a ceremony tool) → plan → one feature → verify → PR
                                risk tiers: low = agent + CI, medium = your review, high = you write/pair
L3  HARNESS: SENSORS            check.sh (lint/types/unit), arch tests, e2e on emulator, mutation tests later,
                                separate reviewer, CI required to merge
L2  HARNESS: GUIDES             AGENTS.md map, docs/ tree, path rules, skills; pruned every model upgrade
L1  HARNESS: SAFETY             sandbox, permission deny-list, protected paths, no secrets in reach
L0  FOUNDATIONS (DORA)          git, small PRs, CI, tests that exist before the agent arrives
+   FEEDBACK FLYWHEEL           end of each session: "should a rule/check change?" → small harness edit
+   MEASURE                     your own cycle time, rework and bugs: not lines of AI code
```


## 11. Stack-aware harness: one core + modules per stack and backend

> Added 2026-12-09. The request: a harness with a general core that applies to any project, plus **modules** for the project type (Android, KMP, Svelte, React, Expo…) and the backend (Supabase…). It should also be able to **create the project from scratch** with the official command-line tools.

### 11.1 Is it possible? Yes. And the ecosystem is already moving this way

**Official tools now ship agent support themselves** (verified 2026-12-09 in the official docs or blogs unless marked):

| Stack | Official scaffold command | Official agent pieces |
|---|---|---|
| **Android** | Android CLI 1.0 (Google I/O '26). `android create …` to make a project (*seen in community guides; check the exact template names*) | `android init` installs the Android CLI skill into your agents. `android skills list` / `android skills add` for official skills (XML→Compose, edge-to-edge, Navigation 3…). Journeys for UI checks |
| **KMP** | Kotlin Toolchain: `kotlin new` (0.13, Oct 2026). It offers to add **AGENTS.md + MCP config** | `npx skills add kotlin/kotlin-agent-skills` (0.14 added Toolchain skills). iOS part is **Mac-only** |
| **Svelte** | `npx sv create`, `sv add`, `sv check` | `npx sv add ai-tools` → the official **Svelte plugin for Claude Code** (MCP server + skills + subagents, self-updating) or individual tools |
| **React / Next** | Vite or Next scaffolders (*not checked this session*) | Vercel `react-best-practices` skill (`npx skills add vercel-labs/agent-skills`). InfoQ notes supply-chain concerns |
| **Expo / RN** | `create-expo-app` writes an **AGENTS.md** pointing to docs for your SDK version | Expo Skills ([docs](https://docs.expo.dev/skills/)) |
| **Supabase** | `supabase` CLI (local stack, migrations) | `npx skills add supabase/agent-skills` + Supabase MCP server |

Two cross-tool pieces tie it together:
- **`npx skills`** (Vercel Labs' open skills CLI): installs skills from a GitHub repo into Claude Code and many other agents, per project or globally.
- **Claude Code plugins + marketplaces**: a marketplace is a git repo (it can be private) with `.claude-plugin/marketplace.json`. A plugin bundles skills, subagents, hooks and MCP config. A project can list its marketplace and enabled plugins in its committed `.claude/settings.json`, so anyone who opens it gets the same harness. Thoughtworks rates **agent plugin marketplaces Trial** (Nov 2026).

**It has been tried. Closest prior art:**
- **Agent OS** (Builder Methods): "profiles" per stack, made of standards, workflows and templates. Profiles **inherit** (general → React/Rails), and a script installs them into a project with `--profile <name>`. This is almost exactly the shape you described. It's community, not official.
- **GitHub Spec Kit**: `specify init` asks which agent you use and writes the matching files. Same "init with options" pattern, but for specs.
- **Copier** (template engine): unlike cookiecutter, it can **update** projects that were already generated when the template changes. It stores your answers in the project and merges template changes later.
- Community skill packs for KMP/Compose exist (e.g. `kmp-agent-skills` with a `/kmp-new-project` command). They're unofficial, so read them before installing (Radar Caution: "agent skill cognitive surrender").

### 11.2 Prompt, documents, or script? A mix, each for what it's good at

| Form | Good for | Bad for | Use it for |
|---|---|---|---|
| **One prompt in a repo** | Quick start | Not repeatable, can't be updated, no enforcement | ❌ not the main mechanism |
| **Documents + skills** (inferential) | Judgment: interviewing you, filling ARCHITECTURE.md, choosing options, explaining | Exact, repeatable file operations | The **brain**: `/new-project`, `/adopt`, `/feature`, `/retro` |
| **Scripts** (computational) | Deterministic steps: run scaffolders, copy and merge templates, write settings, run checks | Decisions | The **hands**: `apply-module`, `check.sh`, `verify-harness` |
| **Plugin hooks + CI** (enforced) | Rules that must always hold | Anything needing judgment | The **guardrails** |

This is Böckeler's guides/sensors split applied to the harness itself. As the skills post puts it, "code is better for deterministic operations".

### 11.3 Proposed architecture

**Design rule: wrap the official tools, don't replace them.** Official scaffolders and skills stay current with each SDK release. Your modules only add what the officials don't have: your conventions, check commands, CI, hooks, known failure modes, and the module glue. This also follows the Radar's "anchoring coding agents to a reference application" (Trial): **static templates decay**, so point agents at living official sources.

```
agent-harness/                         ← its own repo (you create it), = a Claude Code plugin marketplace
  .claude-plugin/marketplace.json
  plugins/
    core/                              ← applies to every project
      skills/new-project/              interview → plan → dry-run → scaffold → layer modules → verify
      skills/adopt/                    add the harness to an EXISTING repo (detects the stack)
      skills/feature/                  spec → plan → one feature → verify → PR
      skills/retro/                    feedback flywheel: should a rule/check change? prune
      agents/reviewer.md               read-only, fresh context
      hooks/                           protect paths, stop-until-green (calls scripts/check.sh)
      templates/                       AGENTS.md base, docs/ tree, progress.md, features.json, ci base
    stack-android/                     ← one plugin per stack
      module.yaml                      the contract (below)
      templates/ rules/ skills/ hooks/ ci/
    stack-kmp/  stack-svelte/  stack-react/  stack-expo/
    backend-supabase/                  ← backends/services are modules too (backend-firebase, ktor…)
  scripts/
    apply-module.(sh|py)               deterministic: copy, merge AGENTS fragments, write settings
    verify-harness.sh                  harness tests: does each module's check pass on a fresh scaffold?
  tests/                               fixture projects per stack (the harness's own CI)
```

**The module contract (`module.yaml`)**, so every stack plugs in the same way. Fields:
- `scaffold`: the official create command + flags (with a dry-run if one exists)
- `official_skills`: the commands that install vendor skills, **pinned** to a version or commit
- `mcp`: the official MCP servers to register
- `check`: what `scripts/check.sh` runs for this stack (e.g. `./gradlew lint detekt testDebugUnitTest`)
- `e2e`: how to verify like a user (Journeys / Maestro / Playwright)
- `agents_fragment`: lines merged into AGENTS.md (commands, conventions, "don't use X")
- `rules`: path-scoped rules (e.g. `**/ui/**` → Compose rules)
- `failure_modes`: known agent mistakes for this stack (e.g. kapt instead of KSP, old Expo APIs). They feed the reviewer
- `requires`: e.g. `machine: mac` for KMP iOS, `node >= X`
- `conflicts` / `depends_on`: e.g. `backend-supabase` depends on any app stack

**Inside a project after setup**, `.harness/harness.yaml` records which modules and versions were applied plus your answers (the Copier idea). `/harness:update` can then show what changed upstream and propose a diff. Parts delivered as **plugins** (skills, hooks, agents) update centrally. Only **project content** (AGENTS.md, docs/, check.sh, CI) is copied, and that part is yours to edit.

**The `/new-project` flow** (e.g. "a Svelte app with Supabase auth and a todo list"):
1. **Interview**: stack, backend, name, package/bundle id, target platforms.
2. **Plan + dry-run**: show the exact commands and files. You approve.
3. **Scaffold** with the official CLI → `git init` → commit "scaffold (official template)".
4. **Layer** core → stack → backend via `apply-module` → install pinned official skills → commit "harness".
5. **Verify**: run `check.sh` and one smoke e2e, and show the output as evidence → commit.
6. **First spec**: the agent writes `docs/specs/<feature>.md` from your request. You review it before any feature code.

The separate commits matter: you can always see what the official template made, what the harness added, and what the agent built.

### 11.4 Risks to design against

- **Template rot.** Böckeler: harness templates have the same versioning problem as service templates. → Wrap official tools, pin versions, record them in harness.yaml, and run the harness's own CI (fresh scaffold per stack) on a schedule.
- **Too many skills.** Installing every vendor skill brings back instruction bloat and tool-choice problems (Anthropic: tool choice degrades past ~30–50 tools). → Each module installs only the skills you've **read and chosen**.
- **Supply chain.** Third-party skills and MCP servers run with your permissions. → Prefer official vendors, pin commits, review before installing, sandbox.
- **Module conflicts** (two modules writing the same file or rule). → Fragments are merged by script with clear markers, plus a `verify-harness` check.
- **Losing track of the code.** → The `/feature` flow requires an approved spec, a reviewed diff and evidence from checks before merging (section 7).

## 12. Open questions to decide together (work through in order)

Each answer becomes an ADR in the harness repo (`docs/decisions/`).

**A. Scope and home**
1. Repo name, public or private? (Public works as a portfolio piece. Private leaves room for notes about private projects.)
2. Agent scope: Claude Code only (plugins, hooks), or also AGENTS.md-first so Codex/Cursor/Gemini work? (Only Claude Code is in use today; AGENTS.md costs little.)
3. Which stacks in v1? Suggestion: **core + the one stack of your next real project** first, then add one stack at a time, each driven by a real project.

**B. Core (sections 4–6)**
4. Minimal AGENTS.md template: which headings? What is the line budget (100? 150?)?
5. docs/ tree: keep all of section 6, or start smaller (specs, decisions, progress) and add as needed?
6. Which hooks in v1: protect paths, format-on-edit, stop-until-green? Which commands go on the deny list?
7. Feature list as JSON (Anthropic) or just specs + progress.md?
8. Reviewer: subagent, separate session, or `/code-review`? With which "skip style" rules?

**C. Modules (section 11)**
9. Finalize the `module.yaml` fields. What does a module *never* do (e.g. touch your source code)?
10. Script language for `apply-module`: shell (no dependencies), Python, or Copier itself?
11. Update strategy: plugin updates + harness.yaml diff, or Copier `update`?
12. For each stack: which official skills to pin, after reading them.

**D. Workflow and oversight (section 10.5)**
13. Your risk tiers: what counts as low / medium / high in your projects (e.g. auth, payments, migrations = high)?
14. What do you measure (cycle time, rework, bugs found after merge), and where is it logged?

**E. Verification of the harness itself**
15. How do we test the harness: fixture projects per stack in CI, and/or a small eval (10 golden tasks, Anthropic's suggestion)?
16. When do we prune: every model upgrade, monthly, or both?

## Sources

Primary (read in full):
- Anthropic, [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) (2025-11-26)
- Anthropic, [Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps) (2026-03-24)
- Claude, [Building agents: When to fold subagents into your main agent loop](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop) (2026-10-22)
- Claude, [Steering Claude Code: CLAUDE.md, skills, hooks, subagents](https://claude.com/resources/articles/steering-claude-code-skills-hooks-rules-subagents-and-more) (2026-06-18)
- Claude Code docs, [Best practices](https://code.claude.com/docs/en/best-practices) (the end of the page was only read as a summary) · [Memory](https://code.claude.com/docs/en/memory) · [Hooks](https://code.claude.com/docs/en/hooks)
- OpenAI, [Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/) (2026-02-11)
- B. Böckeler, [Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html) (2026-04-02)
- Anthropic, [How AI assistance impacts coding skills](https://www.anthropic.com/research/AI-assistance-coding-skills) (2026-01)

Primary, added for section 5 (read in full):
- Anthropic, [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) (2025-09-29)
- Anthropic, [Building agents with the Claude Agent SDK](https://claude.com/blog/building-agents-with-the-claude-agent-sdk) (2025-09-29)
- Anthropic, [Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills) (2025-10-16)
- LangChain, [How agents can use filesystems for context engineering](https://www.langchain.com/blog/how-agents-can-use-filesystems-for-context-engineering) (2025-11-21, argument only)
- Vercel, [We removed 80% of our agent's tools](https://vercel.com/blog/we-removed-80-percent-of-our-agents-tools) (2025-12-22, 5-query internal test)
- Xu et al., [Everything is Context: Agentic File System Abstraction](https://arxiv.org/html/2512.05470v1) (arXiv preprint, 2025-12, no evaluation)

Added for section 10 (read in full unless noted):
- Thoughtworks, [Technology Radar vol 35, Techniques](https://www.thoughtworks.com/en-us/radar/techniques) (2026-11; Adopt/Trial read verbatim, Assess/Caution via summary)
- Google DORA, [Announcing the 2025 DORA Report](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report) (2025-09-23) · [full report](https://dora.dev/dora-report-2025/) (not read)
- METR, [Early-2025 AI and experienced OSS developer productivity](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/) (2025-07) · [We are changing our developer productivity experiment design](https://metr.org/blog/2026-02-24-uplift-update/) (2026-02-24)
- B. Böckeler, [Understanding Spec-Driven Development: Kiro, spec-kit, and Tessl](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html) (2025-10-15)
- Karpathy on "agentic engineering": secondary only, e.g. [startuphub.ai](https://www.startuphub.ai/ai-news/ai-figures/2026/figure-andrej-karpathy-agentic-engineering-sequoia-2026-07-31). The primary post or talk was not read.

Added for section 11 (official docs and blogs, seen in search on 2026-12-09):
- Android, [Android CLI overview](https://developer.android.com/tools/agents/android-cli) · [Android CLI stable 1.0](https://android-developers.googleblog.com/2026/05/android-cli-stable-1-0-agent-development.html) · [Device streaming and Android skills](https://developer.android.com/blog/posts/android-cli-device-streaming-and-skills)
- Kotlin, [Create a KMP app with Kotlin Toolchain](https://kotlinlang.org/docs/multiplatform/kotlin-toolchain.html) · [Toolchain 0.13](https://blog.jetbrains.com/kotlin/2026/10/start-your-next-kmp-app-with-kotlin-toolchain-0-13/) · [Toolchain 0.14](https://blog.jetbrains.com/kotlin/2026/11/kotlin-toolchain-0-14-agentic-development-and-ios-publishing/)
- Svelte, [AI tools in the CLI](https://svelte.dev/docs/cli/ai-tools) · [Svelte plugin](https://svelte.dev/docs/mcp/plugin) · [Svelte skills](https://svelte.dev/docs/ai/skills) · [sveltejs/mcp](https://github.com/sveltejs/MCP)
- Vercel, [Introducing React Best Practices](https://vercel.com/blog/introducing-react-best-practices) · [InfoQ coverage](https://infoq.com/news/2026/02/vercel-react-best-practices) · [skills CLI](https://vercel.com/changelog/introducing-skills-the-open-agent-skills-ecosystem)
- Supabase, [Agent Skills](https://supabase.com/docs/guides/ai-tools/ai-skills)
- Claude Code, [Create a plugin marketplace](https://code.claude.com/docs/en/plugin-marketplaces) · [Host a marketplace](https://code.claude.com/docs/en/plugins/host-marketplace)
- Builder Methods, [Agent OS profiles](https://buildermethods.com/agent-os/profiles) · [repo](https://github.com/buildermethods/agent-os) (community)
- Copier, [Comparisons](https://copier.readthedocs.io/en/latest/comparisons/)
- Community, unverified: [kmp-agent-skills](https://github.com/ronjunevaldoz/kmp-agent-skills), [Android CLI in practice (Medium)](https://medium.com/@sharmapraveen91/android-cli-in-practice-building-an-ai-powered-android-workflow-cdaf1854d582)

Secondary / unverified (seen in search only):
- marmelab, [The State of AI Harness Engineering 2026](https://marmelab.com/blog/2026/09/24/the-state-of-ai-harness-engineering-2026.html)
- arXiv preprints: [Harness Engineering for Agentic AI Coding Tools](https://arxiv.org/pdf/2602.14690), [Lessons Outlive Their Failures: rules for coding agents](https://arxiv.org/pdf/2610.32578), [Instruction stacks of coding agents](https://arxiv.org/pdf/2610.37332), [HarnessSecurity-Bench](https://arxiv.org/pdf/2610.07639)
- Addy Osmani, [AGENTS.md lesson](https://addyosmani.com/agents/15-agents-md/); InfoQ, [AGENTS.md](https://infoq.com/news/2025/08/agents-md/)
- Blog posts that overstate the subagent claim (e.g. [enjoy.dev](https://enjoy.dev/blog/skills-vs-subagents/)). They're useful as a source-check example.
