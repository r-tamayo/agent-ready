// Writes docs/specs/foundation.md (ADR 0009): the spec for turning a fresh
// template into the chosen base. Text only: the agent writes the app code.
//
// plugins/core/foundation.md is the frame. The module and each chosen option may
// add one step, in a `foundation.md` of this shape:
//
//   # Step title
//   What to do.
//   ## Done when
//   - [ ] What must be true.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MergeError, render } from "./merge.ts";
import type { Module } from "./module.ts";

export const SPEC_PATH = "docs/specs/foundation.md";
const INDEX_PATH = "docs/specs/index.md";
const INDEX_ROW = "| [foundation](foundation.md) | draft | high |";

export interface Step {
  title: string;
  body: string;
  doneWhen: string;
}

export function parseStep(text: string, file: string): Step {
  const match = text.match(/^# (.+)\n([\s\S]+?)\n## Done when\n([\s\S]+)$/);
  const items = match?.[3]!.trim().split("\n") ?? [];
  if (!match || items.length === 0 || !items.every((line) => line.startsWith("- [ ] "))) {
    throw new MergeError(`${file}: not a foundation step. Fix: use "# Title", the text, then "## Done when" with only "- [ ] " lines.`);
  }
  return { title: match[1]!.trim(), body: match[2]!.trim(), doneWhen: items.join("\n") };
}

/** The module's own step, then one per chosen option, in the order of its capabilities. */
export function collectSteps(moduleDir: string, module: Module, choices: Record<string, string>): Step[] {
  const files = ["foundation.md", ...module.capabilities.map((c) => join("options", choices[c.id] ?? "none", "foundation.md"))];
  return files.filter((f) => existsSync(join(moduleDir, f))).map((f) => parseStep(readFileSync(join(moduleDir, f), "utf8"), f));
}

/** Writes the spec and lists it in the specs index. An existing spec is never changed; returns what was written. */
export function writeFoundation(projectDir: string, frame: string, steps: Step[], stackLabel: string): string[] {
  const spec = join(projectDir, SPEC_PATH);
  if (existsSync(spec)) return [];
  const index = join(projectDir, INDEX_PATH);
  if (!existsSync(index)) throw new MergeError(`${INDEX_PATH} not found. Fix: apply the core templates before writing the foundation spec.`);

  const vars = {
    stack_label: stackLabel,
    steps: steps.map((s, i) => `### ${i + 1}. ${s.title}\n\n${s.body}`).join("\n\n"),
    acceptance: steps.map((s, i) => `**${i + 1}. ${s.title}**\n\n${s.doneWhen}`).join("\n\n"),
  };
  mkdirSync(dirname(spec), { recursive: true });
  writeFileSync(spec, render(frame, vars, SPEC_PATH));
  writeFileSync(index, `${readFileSync(index, "utf8").trimEnd()}\n${INDEX_ROW}\n`);
  return [SPEC_PATH, INDEX_PATH];
}
