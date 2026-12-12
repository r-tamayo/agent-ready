// Docs check (ADR 0005, 0004, 0016): broken relative links, docs files not
// reachable from docs/index.md, and the AGENTS.md line budget.
// Messages are written for the agent: each one says how to fix the problem.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const AGENTS_MD_WARN_LINES = 120;
export const AGENTS_MD_MAX_LINES = 150;

const SKIPPED_DIRS = new Set([
  ".git",
  "node_modules",
  ".agent",
  "build",
  "dist",
  ".gradle",
  ".idea",
  ".kotlin",
  ".svelte-kit",
]);

export interface Problem {
  file: string;
  line: number;
  message: string;
}

export interface DocsCheckResult {
  errors: Problem[];
  warnings: Problem[];
}

interface Link {
  target: string;
  line: number;
}

/** Finds Markdown links outside code fences and inline code. */
export function extractLinks(markdown: string): Link[] {
  const links: Link[] = [];
  let fence: string | null = null;
  markdown.split("\n").forEach((rawLine, index) => {
    const fenceMatch = rawLine.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1]!;
      if (fence === null) fence = marker[0]!;
      else if (marker[0] === fence) fence = null;
      return;
    }
    if (fence !== null) return;
    const line = rawLine.replace(/`[^`]*`/g, "");
    const lineNumber = index + 1;
    for (const match of line.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
      links.push({ target: match[1]!, line: lineNumber });
    }
    const reference = line.match(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+.*)?$/);
    if (reference) links.push({ target: reference[1]!, line: lineNumber });
  });
  return links;
}

/** Returns the repo-relative file a link points to, or null for external links and anchors. */
export function resolveLink(fromFile: string, target: string, root: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) return null;
  let path = target.split("#")[0]!.split("?")[0]!;
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path; it will be reported as missing if it doesn't exist.
  }
  const base = path.startsWith("/") ? root : dirname(join(root, fromFile));
  return relative(root, resolve(base, path.replace(/^\/+/, "")));
}

function listMarkdownFiles(root: string, dir = ""): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) files.push(...listMarkdownFiles(root, join(dir, entry.name)));
    } else if (entry.name.endsWith(".md")) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

const toPosix = (path: string) => path.split(sep).join("/");

export function checkDocs(root: string): DocsCheckResult {
  const errors: Problem[] = [];
  const warnings: Problem[] = [];
  const files = listMarkdownFiles(root).map(toPosix).sort();
  const linksByFile = new Map<string, string[]>();

  for (const file of files) {
    const targets: string[] = [];
    for (const link of extractLinks(readFileSync(join(root, file), "utf8"))) {
      const resolved = resolveLink(file, link.target, root);
      if (resolved === null) continue;
      if (resolved.startsWith("..")) {
        errors.push({
          file,
          line: link.line,
          message: `link "${link.target}" points outside the repository. Fix: link to a file inside the repo or use a full URL.`,
        });
        continue;
      }
      if (!existsSync(join(root, resolved))) {
        errors.push({
          file,
          line: link.line,
          message: `broken link "${link.target}" (no file at ${toPosix(resolved)}). Fix: correct the path or remove the link.`,
        });
        continue;
      }
      targets.push(toPosix(resolved));
    }
    linksByFile.set(file, targets);
  }

  const docsFiles = files.filter((file) => file.startsWith("docs/"));
  if (docsFiles.length > 0) {
    if (!docsFiles.includes("docs/index.md")) {
      errors.push({
        file: "docs/index.md",
        line: 1,
        message: "missing. Fix: create docs/index.md and link every file in docs/ from it (directly or through a folder index.md).",
      });
    } else {
      const reachable = new Set<string>(["docs/index.md"]);
      const queue = ["docs/index.md"];
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const target of linksByFile.get(current) ?? []) {
          if (target.startsWith("docs/") && target.endsWith(".md") && !reachable.has(target)) {
            reachable.add(target);
            queue.push(target);
          } else if (target.startsWith("docs/") && isDirectory(join(root, target))) {
            const folderIndex = `${target.replace(/\/$/, "")}/index.md`;
            if (linksByFile.has(folderIndex) && !reachable.has(folderIndex)) {
              reachable.add(folderIndex);
              queue.push(folderIndex);
            }
          }
        }
      }
      for (const file of docsFiles) {
        if (!reachable.has(file)) {
          errors.push({
            file,
            line: 1,
            message:
              "not reachable from docs/index.md. Fix: link it from docs/index.md or from its folder's index.md, or delete it if it is stale.",
          });
        }
      }
    }
  }

  if (existsSync(join(root, "AGENTS.md"))) {
    const lineCount = readFileSync(join(root, "AGENTS.md"), "utf8").replace(/\n$/, "").split("\n").length;
    const budget = `AGENTS.md has ${lineCount} lines (warn at ${AGENTS_MD_WARN_LINES}, max ${AGENTS_MD_MAX_LINES}).`;
    const fix = "Fix: cut what the agent can find in the code, or move area rules to .claude/rules/ and procedures to a skill.";
    if (lineCount > AGENTS_MD_MAX_LINES) errors.push({ file: "AGENTS.md", line: 1, message: `${budget} ${fix}` });
    else if (lineCount >= AGENTS_MD_WARN_LINES) warnings.push({ file: "AGENTS.md", line: 1, message: `${budget} ${fix}` });
  }

  return { errors, warnings };
}

function isDirectory(path: string): boolean {
  return existsSync(path) && statSync(path).isDirectory();
}

function main(): void {
  const root = resolve(process.argv[2] ?? ".");
  const { errors, warnings } = checkDocs(root);
  for (const w of warnings) console.warn(`warning: ${w.file}:${w.line}: ${w.message}`);
  for (const e of errors) console.error(`error: ${e.file}:${e.line}: ${e.message}`);
  if (errors.length > 0) {
    console.error(`docs check: ${errors.length} error(s)`);
    process.exit(1);
  }
  console.log(`docs check: ok${warnings.length > 0 ? ` (${warnings.length} warning(s))` : ""}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
