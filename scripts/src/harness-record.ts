// .harness/harness.yaml (ADR 0003, 0009): the record of what agent-ready applied to a
// project. /harness-update compares it with newer versions; file fingerprints tell
// whether the developer changed a file since it was written. No secrets go in here.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parse, stringify } from "yaml";

export const RECORD_PATH = ".harness/harness.yaml";
export const RECORD_FORMAT = 1;

export interface LayerRecord {
  id: string;
  version: string;
  permissions: { deny: string[]; ask: string[] };
  gitignore: string[];
  /** Files this layer created, mapped to the sha256 of their content when the record was written. */
  files: Record<string, string>;
}

export interface HarnessRecord {
  format: number;
  created: string;
  updated: string;
  stack: { module: string; version: string };
  preset: string;
  answers: Record<string, string>;
  choices: Record<string, string>;
  layers: LayerRecord[];
  skills: { name: string; pin: string }[];
  integrations: { module: string; version: string }[];
}

export const fingerprint = (content: string) => createHash("sha256").update(content).digest("hex");

/** Fingerprints project files as they are now. Missing files are left out. */
export function fingerprintFiles(projectDir: string, paths: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const path of [...paths].sort()) {
    const file = join(projectDir, path);
    if (existsSync(file)) result[path] = fingerprint(readFileSync(file, "utf8"));
  }
  return result;
}

const HEADER =
  "# Written by agent-ready. /harness-update reads it to compare against newer versions.\n" +
  "# Change it only through /harness-update.\n";

const sortKeys = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** Serializes with a fixed key order so diffs of this file stay small. */
export function stringifyRecord(record: HarnessRecord): string {
  const ordered = {
    format: record.format,
    created: record.created,
    updated: record.updated,
    stack: { module: record.stack.module, version: record.stack.version },
    preset: record.preset,
    answers: record.answers,
    choices: record.choices,
    layers: record.layers.map((l) => ({
      id: l.id,
      version: l.version,
      permissions: { deny: l.permissions.deny, ask: l.permissions.ask },
      gitignore: l.gitignore,
      files: sortKeys(l.files),
    })),
    skills: record.skills.map((s) => ({ name: s.name, pin: s.pin })),
    integrations: record.integrations.map((i) => ({ module: i.module, version: i.version })),
  };
  return HEADER + stringify(ordered, { lineWidth: 0 });
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER = /^\d+\.\d+\.\d+$/;
type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isStringMap = (v: unknown): v is Record<string, string> => isObject(v) && Object.values(v).every((x) => typeof x === "string");

export function parseRecord(text: string, file = RECORD_PATH): { record?: HarnessRecord; errors: string[] } {
  const errors: string[] = [];
  const err = (path: string, problem: string, fix: string) => errors.push(`${file}: ${path}: ${problem}. Fix: ${fix}.`);
  let raw: unknown;
  try {
    raw = parse(text);
  } catch (e) {
    return { errors: [`${file}: (root): YAML does not parse (${(e as Error).message}). Fix: restore it from git history.`] };
  }
  if (!isObject(raw)) return { errors: [`${file}: (root): not a YAML mapping. Fix: restore it from git history.`] };

  if (raw.format !== RECORD_FORMAT) {
    err("format", `unsupported format ${JSON.stringify(raw.format)}`, `this agent-ready reads format ${RECORD_FORMAT}; update the core plugin`);
  }
  for (const key of ["created", "updated"]) {
    if (typeof raw[key] !== "string" || !DATE.test(raw[key])) err(key, "not a YYYY-MM-DD date", "restore it from git history");
  }
  if (!isObject(raw.stack) || typeof raw.stack.module !== "string" || !/^stack-[a-z0-9-]+$/.test(raw.stack.module)) {
    err("stack.module", "missing or not a stack module name", "set it to the stack module used, e.g. stack-android");
  } else if (typeof raw.stack.version !== "string" || !SEMVER.test(raw.stack.version)) {
    err("stack.version", "not a semver version", "restore it from git history");
  }
  if (typeof raw.preset !== "string" || raw.preset === "") err("preset", "missing", "set it to recommended or step-by-step");
  if (!isStringMap(raw.answers)) err("answers", "not a map of strings", "restore it from git history");
  if (!isStringMap(raw.choices)) err("choices", "not a map of strings", "restore it from git history");

  if (!Array.isArray(raw.layers) || raw.layers.length === 0) {
    err("layers", "missing or empty", "restore it from git history");
  } else {
    raw.layers.forEach((layer: unknown, i) => {
      const path = `layers[${i}]`;
      if (!isObject(layer) || typeof layer.id !== "string" || typeof layer.version !== "string") {
        err(path, "needs `id` and `version`", "restore it from git history");
        return;
      }
      if (i === 0 && layer.id !== "core") err(`${path}.id`, `first layer is "${layer.id}"`, "core is always applied first");
      const permissions = layer.permissions;
      if (!isObject(permissions) || !isStringArray(permissions.deny) || !isStringArray(permissions.ask)) {
        err(`${path}.permissions`, "needs `deny` and `ask` lists", "restore it from git history");
      }
      if (!isStringArray(layer.gitignore)) err(`${path}.gitignore`, "not a list", "restore it from git history");
      if (!isStringMap(layer.files)) {
        err(`${path}.files`, "not a map of path to fingerprint", "restore it from git history");
      } else {
        for (const [f, hash] of Object.entries(layer.files)) {
          if (!/^[0-9a-f]{64}$/.test(hash)) err(`${path}.files["${f}"]`, "not a sha256 fingerprint", "restore it from git history");
        }
      }
    });
  }
  if (!Array.isArray(raw.skills) || !raw.skills.every((s) => isObject(s) && typeof s.name === "string" && typeof s.pin === "string" && /^[0-9a-f]{40}$/.test(s.pin))) {
    err("skills", "each skill needs `name` and a 40-character commit `pin`", "restore it from git history");
  }
  if (!Array.isArray(raw.integrations) || !raw.integrations.every((x) => isObject(x) && typeof x.module === "string" && typeof x.version === "string")) {
    err("integrations", "each integration needs `module` and `version`", "restore it from git history");
  }

  if (errors.length > 0) return { errors };
  return { record: raw as unknown as HarnessRecord, errors };
}

export function readRecord(projectDir: string): { record?: HarnessRecord; errors: string[] } {
  const file = join(projectDir, RECORD_PATH);
  if (!existsSync(file)) {
    return { errors: [`${RECORD_PATH}: missing. Fix: this project was not created by agent-ready, or the file was deleted; restore it from git history.`] };
  }
  return parseRecord(readFileSync(file, "utf8"));
}

/**
 * Writes the record. When one already exists, its `created` date is kept and
 * `updated` becomes `today`.
 */
export function writeRecord(projectDir: string, record: Omit<HarnessRecord, "created" | "updated" | "format">, today: string): HarnessRecord {
  const file = join(projectDir, RECORD_PATH);
  const previous = existsSync(file) ? parseRecord(readFileSync(file, "utf8")).record : undefined;
  const full: HarnessRecord = { format: RECORD_FORMAT, created: previous?.created ?? today, updated: today, ...record };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, stringifyRecord(full));
  return full;
}
