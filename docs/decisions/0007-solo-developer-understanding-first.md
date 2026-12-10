# 0007. Built for one developer, understanding first

- **Status:** Accepted (2026-12-10)
- **Applies to:** every other decision; when two options conflict, this one wins

## Decision

agent-ready is for **a single developer doing meaningful, high-quality work with AI**, not for teams or organizations. Its workflow is **supervised work sessions**: you sit with the agent, take one feature from spec to verified commit, and pick up the next one in the next session.

The harness must keep the developer **understanding and able to work in the code**. Anything that makes it easy to approve work you haven't understood is a defect.

### Commitments

1. **You own the spec.** No feature code before you have read and approved its spec.
2. **Small, reviewable changes.** One feature per session, sized to be reviewed in one sitting. If a plan grows past that, the agent splits it.
3. **Explain, then ask.** Before commit, the agent walks you through the non-obvious changes and you ask until you understand them. (In the Anthropic study, this "generate, then ask" pattern scored 86% on understanding; full delegation scored under 40%.)
4. **You form the debugging hypothesis first.** Debugging workflows ask for your guess before the agent investigates. Debugging is the skill that dropped most with AI.
5. **Evidence, not claims.** "Done" means command output, test results or screenshots you can check, never "tests pass".
6. **Review aids, never review replacements.** Reviewer agents and checks point you at what to look at; the human review still happens and still decides.
7. **No unattended runs or auto-merge by default.** You commit and merge.

### Not supported (by design)

- Overnight or unattended multi-feature runs, auto-merge, and approval steps you can't really judge.

## Why

- **Understanding drops with delegation** (Anthropic RCT, research §7): AI users scored lower on understanding, most of all on debugging; how AI was used mattered more than whether.
- **Large changes hurt stability** (DORA 2025, §10.2): throughput rose but stability fell, linked to bigger changes without controls. Overnight runs produce exactly those big diffs.
- **The failure modes to design against** (Thoughtworks Radar, §10.3): human-in-the-loop theater, meat proxy, cognitive surrender. A large diff reviewed the next morning invites all three.
- **Behaviour checks are not good enough yet** (Böckeler, §2), so unattended work can't be trusted to verify itself. Unattended runs are a Radar *Trial* item that depends on a mature harness and team-level oversight, which a solo setup doesn't have.

## Revisit when

Behaviour verification becomes reliable enough that a diff can be trusted without line-by-line understanding. Until then, unattended runs stay out of scope.
