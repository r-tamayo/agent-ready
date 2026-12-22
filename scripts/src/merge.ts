// Merges module lines and files into a project (ADR 0004, 0009).
//
// - Lines go after a template slot (`agent-ready:slot <name>`), wrapped in
//   `agent-ready:<block>:<slot>:begin/end` markers in the file's comment style.
// - Applying the same block again replaces it; text outside markers is never touched.
// - Whole files are copied only when missing; an existing, different file is a
//   conflict: the proposed version goes to .agent/scratch/ for a diff, nothing is overwritten.

import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, sep } from "node:path";

export class MergeError extends Error {}

export type Vars = Record<string, string>;

/** Fills `{{name}}` placeholders. GitHub Actions `${{ ... }}` expressions are left alone. */
export function render(text: string, vars: Vars, file: string): string {
  return text.replace(/(?<!\$)\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g, (_, name: string) => {
    const value = vars[name];
    if (value === undefined) {
      throw new MergeError(
        `${file}: unknown variable {{${name}}}. Fix: use one of ${Object.keys(vars).sort().join(", ") || "(none)"}, or remove the placeholder.`,
      );
    }
    return value;
  });
}

interface CommentStyle {
  open: string;
  close: string;
}

export function commentStyle(file: string): CommentStyle {
  const ext = extname(file).toLowerCase();
  if (ext === ".md" || ext === ".html" || ext === ".xml") return { open: "<!-- ", close: " -->" };
  if ([".kt", ".kts", ".ts", ".js", ".java", ".gradle", ".swift", ".dart"].includes(ext)) return { open: "// ", close: "" };
  return { open: "# ", close: "" };
}

const marker = (style: CommentStyle, indent: string, text: string) => `${indent}${style.open}agent-ready:${text}${style.close}`;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

function findSlot(lines: string[], file: string, slot: string): number {
  const pattern = new RegExp(`agent-ready:slot ${escape(slot)}(?![a-z0-9-])`);
  const found = lines.flatMap((line, i) => (pattern.test(line) ? [i] : []));
  if (found.length === 0) {
    throw new MergeError(
      `${file}: slot "${slot}" not found. Fix: restore the line "agent-ready:slot ${slot}" (as a comment) where module lines belong, or remove the fragment.`,
    );
  }
  if (found.length > 1) {
    throw new MergeError(`${file}: slot "${slot}" appears ${found.length} times. Fix: keep exactly one "agent-ready:slot ${slot}" line.`);
  }
  return found[0]!;
}

function findBlock(lines: string[], block: string, slot: string): { begin: number; end: number } | null {
  const begin = lines.findIndex((l) => l.includes(`agent-ready:${block}:${slot}:begin`));
  if (begin === -1) return null;
  const end = lines.findIndex((l, i) => i > begin && l.includes(`agent-ready:${block}:${slot}:end`));
  if (end === -1) return null;
  return { begin, end };
}

/** Inserts or replaces `block`'s lines after `slot`. Blocks already under the slot keep their order. */
export function applyBlock(content: string, file: string, slot: string, block: string, body: string): string {
  const lines = content.split("\n");
  const slotIndex = findSlot(lines, file, slot);
  const indent = lines[slotIndex]!.match(/^\s*/)![0];
  const style = commentStyle(file);
  const bodyLines = body.replace(/\n+$/, "").split("\n").map((l) => (l.trim() === "" ? "" : indent + l));
  const blockLines = [marker(style, indent, `${block}:${slot}:begin`), ...bodyLines, marker(style, indent, `${block}:${slot}:end`)];

  const existing = findBlock(lines, block, slot);
  if (body.trim() === "") return existing ? removeBlock(content, slot, block) : content;
  if (existing) {
    lines.splice(existing.begin, existing.end - existing.begin + 1, ...blockLines);
    return lines.join("\n");
  }

  let insertAt = slotIndex + 1;
  while (insertAt < lines.length && /agent-ready:[^ ]+:begin/.test(lines[insertAt]!)) {
    const end = lines.findIndex((l, i) => i > insertAt && /agent-ready:[^ ]+:end/.test(l));
    if (end === -1) break;
    insertAt = end + 1;
  }
  lines.splice(insertAt, 0, ...blockLines);
  return lines.join("\n");
}

/** Removes `block`'s lines under `slot`, if present. */
export function removeBlock(content: string, slot: string, block: string): string {
  const lines = content.split("\n");
  const existing = findBlock(lines, block, slot);
  if (!existing) return content;
  lines.splice(existing.begin, existing.end - existing.begin + 1);
  return lines.join("\n");
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const posix = (p: string) => p.split(sep).join("/");

export interface Fragment {
  target: string;
  slot: string;
  source: string;
}

/** `fragments/AGENTS.md/conventions.md` → target `AGENTS.md`, slot `conventions`. */
export function collectFragments(sourceDir: string): Fragment[] {
  const root = join(sourceDir, "fragments");
  return walk(root)
    .map((source) => {
      const rel = posix(relative(root, source));
      const name = basename(rel);
      return { target: posix(dirname(rel)), slot: name.includes(".") ? name.slice(0, name.indexOf(".")) : name, source };
    })
    .sort((a, b) => a.source.localeCompare(b.source));
}

export interface Layer {
  /** Folder with optional `fragments/` and `files/` subfolders. */
  sourceDir: string;
  /** Marker id, e.g. `stack-android` or `stack-android/koin`. */
  block: string;
}

export interface Conflict {
  path: string;
  proposed: string;
}

export interface ApplyResult {
  written: string[];
  conflicts: Conflict[];
}

const CONFLICT_DIR = ".agent/scratch/agent-ready/proposed";

/** Copies a tree of files into the project, never overwriting a different existing file. */
export function copyFiles(fromDir: string, projectDir: string, vars: Vars, skip: string[] = []): ApplyResult {
  const result: ApplyResult = { written: [], conflicts: [] };
  for (const source of walk(fromDir)) {
    const rel = posix(relative(fromDir, source));
    if (skip.includes(rel)) continue;
    const text = render(readFileSync(source, "utf8"), vars, rel);
    const target = join(projectDir, rel);
    const executable = (statSync(source).mode & 0o111) !== 0;
    if (existsSync(target)) {
      if (readFileSync(target, "utf8") === text) continue;
      const proposed = posix(join(CONFLICT_DIR, rel));
      mkdirSync(dirname(join(projectDir, proposed)), { recursive: true });
      writeFileSync(join(projectDir, proposed), text);
      result.conflicts.push({ path: rel, proposed });
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    if (executable) chmodSync(target, 0o755);
    result.written.push(rel);
  }
  return result;
}

/** Applies one layer: its `files/` first (so fragments can target them), then its fragments. */
export function applyLayer(projectDir: string, layer: Layer, vars: Vars): ApplyResult {
  const result = copyFiles(join(layer.sourceDir, "files"), projectDir, vars);
  for (const fragment of collectFragments(layer.sourceDir)) {
    const target = join(projectDir, fragment.target);
    if (!existsSync(target)) {
      throw new MergeError(
        `${posix(relative(layer.sourceDir, fragment.source))}: target ${fragment.target} does not exist in the project. Fix: rename the fragment folder to an existing file, or add the file to a layer's files/.`,
      );
    }
    const body = render(readFileSync(fragment.source, "utf8"), vars, fragment.target);
    const before = readFileSync(target, "utf8");
    const after = applyBlock(before, fragment.target, fragment.slot, layer.block, body);
    if (after !== before) {
      writeFileSync(target, after);
      if (!result.written.includes(fragment.target)) result.written.push(fragment.target);
    }
  }
  return result;
}

/**
 * Takes a layer's lines and files out of the project. A file the developer changed
 * is left in place and reported in `kept`.
 */
export function removeLayer(projectDir: string, layer: Layer, vars: Vars): { removed: string[]; kept: string[] } {
  const removed: string[] = [];
  const kept: string[] = [];
  for (const fragment of collectFragments(layer.sourceDir)) {
    const target = join(projectDir, fragment.target);
    if (!existsSync(target)) continue;
    const before = readFileSync(target, "utf8");
    const after = removeBlock(before, fragment.slot, layer.block);
    if (after === before) continue;
    writeFileSync(target, after);
    if (!removed.includes(fragment.target)) removed.push(fragment.target);
  }
  const files = join(layer.sourceDir, "files");
  for (const source of walk(files)) {
    const rel = posix(relative(files, source));
    const target = join(projectDir, rel);
    if (!existsSync(target)) continue;
    if (readFileSync(target, "utf8") === render(readFileSync(source, "utf8"), vars, rel)) {
      rmSync(target);
      removed.push(rel);
    } else {
      kept.push(rel);
    }
  }
  return { removed, kept };
}
