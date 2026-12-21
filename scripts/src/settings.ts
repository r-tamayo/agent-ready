// Merges module permission rules into .claude/settings.json and module ignore
// patterns into .gitignore (ADR 0006, 0009). Both only add: rules and entries the
// project added itself are never removed, and `allow` is never touched.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export class SettingsError extends Error {}

export interface PermissionAddition {
  /** Marker id of the layer adding the rules, e.g. `stack-android` or `stack-android/koin`. */
  source: string;
  deny: string[];
  ask: string[];
}

/** Rules each source actually added (already-present rules are not listed). */
export type AddedRules = Record<string, { deny: string[]; ask: string[] }>;

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

export function mergePermissions(settings: Json, additions: PermissionAddition[]): { settings: Json; added: AddedRules } {
  const result = structuredClone(settings);
  if (result.permissions !== undefined && !isObject(result.permissions)) {
    throw new SettingsError(`.claude/settings.json: "permissions" is not an object. Fix: make it { "deny": [...], "ask": [...] }.`);
  }
  const permissions = (result.permissions ??= {}) as Json;
  const list = (key: "deny" | "ask"): string[] => {
    const value = (permissions[key] ??= []);
    if (!Array.isArray(value)) {
      throw new SettingsError(`.claude/settings.json: "permissions.${key}" is not a list. Fix: make it a list of rule strings.`);
    }
    return value as string[];
  };
  const deny = list("deny");
  const ask = list("ask");
  const added: AddedRules = {};

  for (const addition of additions) {
    const record = (added[addition.source] ??= { deny: [], ask: [] });
    for (const rule of addition.deny) {
      if (!deny.includes(rule)) {
        deny.push(rule);
        record.deny.push(rule);
      }
    }
    for (const rule of addition.ask) {
      // Deny is evaluated first, so a rule that is already denied gains nothing from `ask`.
      if (!deny.includes(rule) && !ask.includes(rule)) {
        ask.push(rule);
        record.ask.push(rule);
      }
    }
  }
  return { settings: result, added };
}

export function applyPermissions(projectDir: string, additions: PermissionAddition[]): AddedRules {
  const file = join(projectDir, ".claude/settings.json");
  if (!existsSync(file)) {
    throw new SettingsError(".claude/settings.json is missing. Fix: copy the core templates before applying modules.");
  }
  let settings: unknown;
  try {
    settings = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new SettingsError(`.claude/settings.json does not parse (${(e as Error).message}). Fix: correct the JSON.`);
  }
  if (!isObject(settings)) throw new SettingsError(".claude/settings.json is not a JSON object. Fix: correct the file.");
  const merged = mergePermissions(settings, additions);
  writeFileSync(file, `${JSON.stringify(merged.settings, null, 2)}\n`);
  return merged.added;
}

const BEGIN = "# agent-ready:begin";
const END = "# agent-ready:end";
const normalize = (entry: string) => entry.trim().replace(/^\//, "");

/** Rebuilds the agent-ready block at the end of a .gitignore, skipping entries the file already has. */
export function mergeGitignore(content: string | null, entries: string[]): string {
  const lines = (content ?? "").split("\n");
  const begin = lines.indexOf(BEGIN);
  const end = begin === -1 ? -1 : lines.indexOf(END, begin);
  const outside = begin === -1 || end === -1 ? lines : [...lines.slice(0, begin), ...lines.slice(end + 1)];

  const existing = new Set(outside.map(normalize).filter((l) => l !== "" && !l.startsWith("#")));
  const wanted: string[] = [];
  for (const entry of entries) {
    const key = normalize(entry);
    if (key === "" || key.startsWith("#") || existing.has(key) || wanted.some((w) => normalize(w) === key)) continue;
    wanted.push(entry.trim());
  }

  let body = outside.join("\n").replace(/\n+$/, "");
  if (wanted.length > 0) body += `${body === "" ? "" : "\n\n"}${[BEGIN, ...wanted, END].join("\n")}`;
  return body === "" ? "" : `${body}\n`;
}

export function applyGitignore(projectDir: string, entries: string[]): void {
  const file = join(projectDir, ".gitignore");
  const before = existsSync(file) ? readFileSync(file, "utf8") : null;
  const after = mergeGitignore(before, entries);
  if (after !== (before ?? "")) writeFileSync(file, after);
}

/** Reads an entry list file (one pattern per line, # comments allowed). */
export function readEntries(file: string): string[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));
}
