// Risk tier of a change (ADR 0013), computed from the paths it touches and,
// optionally, the spec's `risk:` field; the higher one wins. Patterns live in the
// project-owned .harness/risk.yaml. It never blocks: it always exits 0.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

export const RISK_PATH = ".harness/risk.yaml";
export type Tier = "low" | "medium" | "high";
const ORDER: Tier[] = ["low", "medium", "high"];
const higher = (a: Tier, b: Tier): Tier => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

export class RiskError extends Error {}

/** Glob to RegExp: `**` spans folders, `*` stays inside one folder, `?` is one character. */
export function globToRegExp(glob: string): RegExp {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === "*" && glob[i + 1] === "*") {
      if (glob[i + 2] === "/") {
        out += "(?:.*/)?";
        i += 2;
      } else {
        out += ".*";
        i += 1;
      }
    } else if (c === "*") out += "[^/]*";
    else if (c === "?") out += "[^/]";
    else out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

export interface RiskPatterns {
  high: string[];
  low: string[];
}

export interface FileTier {
  path: string;
  tier: Tier;
  pattern?: string;
}

export interface RiskResult {
  tier: Tier;
  files: FileTier[];
  spec?: { path: string; tier: Tier };
}

export function classify(paths: string[], patterns: RiskPatterns, spec?: { path: string; tier: Tier }): RiskResult {
  const high = patterns.high.map((p) => ({ p, re: globToRegExp(p) }));
  const low = patterns.low.map((p) => ({ p, re: globToRegExp(p) }));
  const files = paths.map((path): FileTier => {
    const h = high.find(({ re }) => re.test(path));
    if (h) return { path, tier: "high", pattern: h.p };
    const l = low.find(({ re }) => re.test(path));
    if (l) return { path, tier: "low", pattern: l.p };
    return { path, tier: "medium" };
  });
  let tier: Tier = files.reduce<Tier>((acc, f) => higher(acc, f.tier), "low");
  if (spec) tier = higher(tier, spec.tier);
  return { tier, files, ...(spec ? { spec } : {}) };
}

export function readRiskPatterns(projectDir: string): RiskPatterns {
  const file = join(projectDir, RISK_PATH);
  if (!existsSync(file)) {
    throw new RiskError(`${RISK_PATH}: missing. Fix: restore it from git history, or create it with \`high:\` and \`low:\` lists of path globs.`);
  }
  const raw = parse(readFileSync(file, "utf8")) as Record<string, unknown> | null;
  const list = (key: string): string[] => {
    const v = raw?.[key] ?? [];
    if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) {
      throw new RiskError(`${RISK_PATH}: ${key}: not a list of path globs. Fix: write one quoted glob per line, e.g. - "**/AndroidManifest.xml".`);
    }
    return v;
  };
  return { high: list("high"), low: list("low") };
}

/** Builds the project's risk.yaml text from each layer's patterns, labelled by layer. */
export function renderRiskFile(layers: { id: string; high: string[]; low: string[] }[]): string {
  const section = (key: "high" | "low") => {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const layer of layers) {
      for (const p of layer[key]) {
        if (seen.has(p)) continue;
        seen.add(p);
        lines.push(`  - ${JSON.stringify(p)}  # ${layer.id}`);
      }
    }
    return lines.length > 0 ? `${key}:\n${lines.join("\n")}` : `${key}: []`;
  };
  return (
    "# Paths that decide a change's risk tier (ADR 0013). Edit freely;\n" +
    "# /add <integration> appends its own. Medium is everything else.\n" +
    `${section("high")}\n# A change touching ONLY these paths can be low.\n${section("low")}\n`
  );
}

export function writeRiskFile(projectDir: string, layers: { id: string; high: string[]; low: string[] }[]): void {
  const file = join(projectDir, RISK_PATH);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderRiskFile(layers));
}

/** Reads `risk: low|medium|high` from a spec's header (front matter or first lines). */
export function readSpecRisk(specFile: string): Tier | undefined {
  if (!existsSync(specFile)) {
    throw new RiskError(`${specFile}: spec not found. Fix: pass the path of an existing spec with --spec.`);
  }
  const head = readFileSync(specFile, "utf8").split("\n").slice(0, 30).join("\n");
  const match = head.match(/^\s*risk:\s*(low|medium|high)\s*$/m);
  return match ? (match[1] as Tier) : undefined;
}

const git = (cwd: string, args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
    .split("\n")
    .filter((l) => l !== "");

/** Files changed against `base` (default HEAD), including staged, unstaged and untracked files. */
export function changedFiles(projectDir: string, base = "HEAD"): string[] {
  let tracked: string[];
  try {
    tracked = git(projectDir, ["diff", "--name-only", base]);
  } catch {
    // No commits yet (or unknown base): everything in the working tree counts.
    tracked = git(projectDir, ["ls-files", "--cached"]);
  }
  const untracked = git(projectDir, ["ls-files", "--others", "--exclude-standard"]);
  return [...new Set([...tracked, ...untracked])].sort();
}

export function formatResult(result: RiskResult): string {
  const lines = [`risk: ${result.tier}`];
  if (result.files.length === 0) lines.push("  (no changed files)");
  for (const f of result.files) lines.push(`  ${f.path}   ${f.pattern ? `matches ${f.pattern} (${f.tier})` : `(${f.tier})`}`);
  if (result.spec) lines.push(`  spec ${result.spec.path} says: ${result.spec.tier}`);
  return lines.join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };
  const projectDir = resolve(value("--dir") ?? ".");
  try {
    const specPath = value("--spec");
    const specTier = specPath ? readSpecRisk(join(projectDir, specPath)) : undefined;
    const result = classify(
      changedFiles(projectDir, value("--base")),
      readRiskPatterns(projectDir),
      specPath && specTier ? { path: specPath, tier: specTier } : undefined,
    );
    console.log(args.includes("--json") ? JSON.stringify(result) : formatResult(result));
  } catch (e) {
    // Never block: report and fall back to the safest tier.
    console.error(`warning: ${(e as Error).message}`);
    console.log(args.includes("--json") ? JSON.stringify({ tier: "high", files: [], error: (e as Error).message }) : "risk: high (fallback: could not compute the tier, so the safest flow is used)");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
