// The module contract (ADR 0009): types, loader and validator for module.yaml.
// Errors are written for agents: each says what is wrong and how to fix it.

import { readFileSync } from "node:fs";
import { parse } from "yaml";

export type ModuleKind = "stack" | "integration";
export type Tier = "choice" | "optional";

export interface Requirement {
  check: string;
  fix: string;
}

export interface Question {
  id: string;
  ask: string;
  example?: string;
  default?: string;
}

/** An official skill: one folder of a GitHub repo at one reviewed commit (ADR 0012). */
export interface Skill {
  name: string;
  /** GitHub `owner/name`. */
  repo: string;
  /** The skill's folder inside the repo. */
  path: string;
  /** Full SHA of the commit that was read and approved. */
  pin: string;
}

export interface Option {
  id: string;
  label: string;
  skills?: Skill[];
}

export interface Capability {
  id: string;
  tier: Tier;
  ask: string;
  options: Option[];
}

export interface Module {
  name: string;
  kind: ModuleKind;
  label: string;
  version: string;
  requires: Requirement[];
  questions: Question[];
  fixed: string[];
  capabilities: Capability[];
  presets: Record<string, Record<string, string>>;
  scaffold?: { run: string[] };
  skills: Skill[];
  permissions: { deny: string[]; ask: string[] };
  gitignore: string[];
  risk: { high: string[]; low: string[] };
}

/** Variables every scaffold command may use besides the module's own question ids. */
export const BUILT_IN_VARIABLES = ["dir"] as const;

const TOP_LEVEL_KEYS = [
  "name", "kind", "label", "version", "requires", "questions", "fixed", "capabilities",
  "presets", "scaffold", "skills", "permissions", "gitignore", "risk",
];

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const ID = /^[a-z][a-z0-9_-]*$/;

export interface ValidationResult {
  module?: Module;
  errors: string[];
}

export function validateModule(raw: unknown, file: string): ValidationResult {
  const errors: string[] = [];
  const err = (path: string, problem: string, fix: string) => errors.push(`${file}: ${path}: ${problem}. Fix: ${fix}.`);

  if (!isObject(raw)) {
    err("(root)", "not a YAML mapping", "start the file with `name:`, `kind:` and the other top-level keys");
    return { errors };
  }

  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.includes(key)) err(key, "unknown key", `remove it or use one of ${TOP_LEVEL_KEYS.join(", ")}`);
  }

  const str = (key: string): string => {
    const v = raw[key];
    if (typeof v !== "string" || v.trim() === "") {
      err(key, "missing or not a string", `set \`${key}:\` to a non-empty string`);
      return "";
    }
    return v;
  };

  const kind = str("kind");
  if (kind && kind !== "stack" && kind !== "integration") err("kind", `"${kind}" is not a module kind`, "use stack or integration");
  const name = str("name");
  if (name && kind && !new RegExp(`^${kind}-[a-z0-9-]+$`).test(name)) {
    err("name", `"${name}" doesn't match its kind`, `name it ${kind}-<something>, lowercase with dashes`);
  }
  const label = str("label");
  const version = str("version");
  if (version && !/^\d+\.\d+\.\d+$/.test(version)) err("version", `"${version}" is not semver`, "use MAJOR.MINOR.PATCH, e.g. 0.1.0");

  const list = <T>(key: string, item: (value: unknown, path: string) => T | undefined): T[] => {
    const v = raw[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      err(key, "not a list", `write \`${key}:\` as a YAML list`);
      return [];
    }
    return v.map((x, i) => item(x, `${key}[${i}]`)).filter((x): x is T => x !== undefined);
  };

  const requires = list<Requirement>("requires", (v, path) => {
    if (isObject(v) && typeof v.check === "string" && typeof v.fix === "string") return { check: v.check, fix: v.fix };
    err(path, "needs `check` (a command) and `fix` (what to tell the developer)", "add both as strings");
    return undefined;
  });

  const questions = list<Question>("questions", (v, path) => {
    if (!isObject(v) || typeof v.id !== "string" || typeof v.ask !== "string") {
      err(path, "needs `id` and `ask`", "add both as strings");
      return undefined;
    }
    if (!ID.test(v.id)) err(`${path}.id`, `"${v.id}" is not a valid id`, "use lowercase letters, digits, _ or -");
    const q: Question = { id: v.id, ask: v.ask };
    if (v.example !== undefined) q.example = String(v.example);
    if (v.default !== undefined) q.default = String(v.default);
    return q;
  });
  checkUnique(questions.map((q) => q.id), "questions", err);

  const fixed = list<string>("fixed", (v, path) => {
    if (typeof v === "string") return v;
    err(path, "not a string", "describe the fixed choice in one line of text");
    return undefined;
  });

  const skill = (v: unknown, path: string): Skill | undefined => {
    if (!isObject(v) || typeof v.name !== "string" || typeof v.repo !== "string" || typeof v.path !== "string" || typeof v.pin !== "string") {
      err(path, "needs `name`, `repo`, `path` and `pin`", "add all four as strings");
      return undefined;
    }
    if (!ID.test(v.name)) err(`${path}.name`, `"${v.name}" is not a valid skill name`, "use lowercase letters, digits, _ or -");
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(v.repo)) {
      err(`${path}.repo`, `"${v.repo}" is not a GitHub repo`, "write it as owner/name, e.g. android/skills");
    }
    if (!v.path.split("/").every((part) => /^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(part))) {
      err(`${path}.path`, `"${v.path}" is not a folder inside the repo`, "write a relative path without .. or a leading slash, e.g. navigation/navigation-3");
    }
    if (!/^[0-9a-f]{40}$/.test(v.pin)) {
      err(`${path}.pin`, `"${v.pin}" is not a full commit SHA`, "pin the 40-character upstream commit you read (ADR 0012)");
    }
    return { name: v.name, repo: v.repo, path: v.path, pin: v.pin };
  };
  const skills = list<Skill>("skills", skill);

  const capabilities = list<Capability>("capabilities", (v, path) => {
    if (!isObject(v) || typeof v.id !== "string" || typeof v.ask !== "string" || !Array.isArray(v.options)) {
      err(path, "needs `id`, `tier`, `ask` and `options`", "add the missing keys");
      return undefined;
    }
    if (v.tier !== "choice" && v.tier !== "optional") {
      err(`${path}.tier`, `"${String(v.tier)}" is not a tier`, "use choice or optional (fixed items go under `fixed:`)");
      return undefined;
    }
    const options = v.options
      .map((o, i): Option | undefined => {
        const optionPath = `${path}.options[${i}]`;
        if (!isObject(o) || typeof o.id !== "string" || typeof o.label !== "string") {
          err(optionPath, "needs `id` and `label`", "add both as strings");
          return undefined;
        }
        const option: Option = { id: o.id, label: o.label };
        if (o.skills !== undefined) {
          option.skills = Array.isArray(o.skills)
            ? o.skills.map((s, j) => skill(s, `${optionPath}.skills[${j}]`)).filter((s): s is Skill => s !== undefined)
            : [];
        }
        return option;
      })
      .filter((o): o is Option => o !== undefined);
    const ids = options.map((o) => o.id);
    checkUnique(ids, `${path}.options`, err);
    if (options.length < 2) err(`${path}.options`, "fewer than two options", "a capability with one answer belongs under `fixed:`");
    if (v.tier === "optional" && !ids.includes("none")) {
      err(`${path}.options`, "optional capability without a `none` option", "add `{ id: none, label: ... }`");
    }
    if (v.tier === "choice" && ids.includes("none")) {
      err(`${path}.options`, "choice capability with a `none` option", "make it `tier: optional`, or remove `none`");
    }
    return { id: v.id, tier: v.tier, ask: v.ask, options };
  });
  checkUnique(capabilities.map((c) => c.id), "capabilities", err);

  const presets: Record<string, Record<string, string>> = {};
  if (raw.presets !== undefined && !isObject(raw.presets)) {
    err("presets", "not a mapping", "write presets as `recommended: { <capability>: <option>, ... }`");
  } else {
    for (const [preset, answers] of Object.entries(raw.presets ?? {})) {
      if (!isObject(answers)) {
        err(`presets.${preset}`, "not a mapping", "map each capability id to an option id");
        continue;
      }
      presets[preset] = {};
      for (const capability of capabilities) {
        const answer = answers[capability.id];
        if (answer === undefined) {
          err(`presets.${preset}.${capability.id}`, "missing", `choose one of ${capability.options.map((o) => o.id).join(", ")}`);
        } else if (!capability.options.some((o) => o.id === answer)) {
          err(
            `presets.${preset}.${capability.id}`,
            `"${String(answer)}" is not an option of capability "${capability.id}"`,
            `use one of ${capability.options.map((o) => o.id).join(", ")}`,
          );
        } else {
          presets[preset][capability.id] = String(answer);
        }
      }
      for (const key of Object.keys(answers)) {
        if (!capabilities.some((c) => c.id === key)) {
          err(`presets.${preset}.${key}`, "no capability with this id", "remove it or add the capability");
        }
      }
    }
  }
  if (capabilities.length > 0 && presets.recommended === undefined) {
    err("presets.recommended", "missing", "add a `recommended` preset that answers every capability (ADR 0009)");
  }

  let scaffold: Module["scaffold"];
  if (raw.scaffold !== undefined) {
    if (!isObject(raw.scaffold) || !isStringArray(raw.scaffold.run) || raw.scaffold.run.length === 0) {
      err("scaffold.run", "not a non-empty list of words", "write the official command as a list, e.g. [android, create, \"--name={{name}}\"]");
    } else {
      scaffold = { run: raw.scaffold.run };
      const known = new Set<string>([...questions.map((q) => q.id), ...BUILT_IN_VARIABLES]);
      for (const word of raw.scaffold.run) {
        for (const match of word.matchAll(/\{\{\s*([a-z0-9_-]+)\s*\}\}/gi)) {
          if (!known.has(match[1]!)) {
            err("scaffold.run", `unknown variable {{${match[1]}}}`, `use a question id or one of ${BUILT_IN_VARIABLES.join(", ")}`);
          }
        }
      }
    }
  } else if (kind === "stack") {
    err("scaffold", "missing for a stack module", "add `scaffold: { run: [...] }` with the official create command");
  }

  const permissions = { deny: [] as string[], ask: [] as string[] };
  if (raw.permissions !== undefined) {
    if (!isObject(raw.permissions)) {
      err("permissions", "not a mapping", "use `{ deny: [...], ask: [...] }`");
    } else {
      for (const key of Object.keys(raw.permissions)) {
        if (key !== "deny" && key !== "ask") {
          err(`permissions.${key}`, "modules may only add deny and ask rules", "remove it; modules never loosen permissions (ADR 0006)");
        } else if (!isStringArray(raw.permissions[key])) {
          err(`permissions.${key}`, "not a list of rule strings", 'write rules like "Read(local.properties)"');
        } else {
          permissions[key] = raw.permissions[key];
        }
      }
    }
  }

  const gitignore = list<string>("gitignore", (v, path) => {
    if (typeof v === "string") return v;
    err(path, "not a string", "write one gitignore pattern per item");
    return undefined;
  });

  const risk = { high: [] as string[], low: [] as string[] };
  if (raw.risk !== undefined) {
    if (!isObject(raw.risk)) {
      err("risk", "not a mapping", "use `{ high: [...], low: [...] }`");
    } else {
      for (const key of Object.keys(raw.risk)) {
        if (key !== "high" && key !== "low") err(`risk.${key}`, "unknown tier", "use high or low (medium is everything else)");
      }
      for (const key of ["high", "low"] as const) {
        const value = raw.risk[key] ?? [];
        if (!isStringArray(value)) err(`risk.${key}`, "not a list of path patterns", 'use globs like "**/AndroidManifest.xml"');
        else risk[key] = value;
      }
    }
  }

  if (errors.length > 0) return { errors };
  return {
    errors,
    module: {
      name, kind: kind as ModuleKind, label, version, requires, questions, fixed, capabilities,
      presets, ...(scaffold ? { scaffold } : {}), skills, permissions, gitignore, risk,
    },
  };
}

function checkUnique(ids: string[], path: string, err: (path: string, problem: string, fix: string) => void): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) err(path, `duplicate id "${id}"`, "give each item a unique id");
    seen.add(id);
  }
}

export function loadModule(file: string): ValidationResult {
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, "utf8"));
  } catch (e) {
    return { errors: [`${file}: (root): YAML does not parse (${(e as Error).message}). Fix: correct the YAML syntax.`] };
  }
  return validateModule(raw, file);
}
