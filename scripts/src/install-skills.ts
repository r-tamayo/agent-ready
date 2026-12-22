// Installs a module's official skills into a project's .claude/skills/, each one
// copied from its repo at the pinned commit (ADR 0012), so the project gets exactly
// the version that was reviewed. Never overwrites a skill that differs.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModule, type Module, type Skill } from "./module.ts";

export const SKILLS_DIR = ".claude/skills";

export class SkillError extends Error {}

export interface InstallResult {
  name: string;
  pin: string;
  status: "installed" | "unchanged" | "conflict";
}

/** The module's own skills plus those of the chosen options. */
export function selectSkills(module: Module, choices: Record<string, string>): Skill[] {
  for (const id of Object.keys(choices)) {
    if (!module.capabilities.some((c) => c.id === id)) {
      throw new SkillError(`choice "${id}" is not a capability of ${module.name}. Fix: use one of ${module.capabilities.map((c) => c.id).join(", ")}.`);
    }
  }
  const skills = [...module.skills];
  for (const capability of module.capabilities) {
    const chosen = choices[capability.id];
    if (chosen === undefined) continue;
    const option = capability.options.find((o) => o.id === chosen);
    if (!option) {
      throw new SkillError(`"${chosen}" is not an option of "${capability.id}". Fix: use one of ${capability.options.map((o) => o.id).join(", ")}.`);
    }
    skills.push(...(option.skills ?? []));
  }
  return skills;
}

const githubUrl = (repo: string) => `https://github.com/${repo}.git`;

/** Relative paths of every file under `dir`. Links are refused: they could point outside the skill. */
function listFiles(dir: string, prefix = ""): string[] {
  return readdirSync(join(dir, prefix)).sort().flatMap((entry) => {
    const path = prefix ? `${prefix}/${entry}` : entry;
    const stat = lstatSync(join(dir, path));
    if (stat.isSymbolicLink()) throw new SkillError(`${path} is a symbolic link. Fix: don't install this skill; pin a commit without links.`);
    return stat.isDirectory() ? listFiles(dir, path) : [path];
  });
}

function sameContent(a: string, b: string): boolean {
  const files = listFiles(a);
  if (files.join("\n") !== listFiles(b).join("\n")) return false;
  return files.every((f) => readFileSync(join(a, f)).equals(readFileSync(join(b, f))));
}

export function installSkill(projectDir: string, skill: Skill, remote: (repo: string) => string = githubUrl): InstallResult {
  const temp = mkdtempSync(join(tmpdir(), "agent-ready-skill-"));
  try {
    const clone = join(temp, "repo");
    mkdirSync(clone);
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: clone, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    try {
      git("init", "-q");
      git("fetch", "-q", "--depth", "1", remote(skill.repo), skill.pin);
      git("-c", "core.autocrlf=false", "checkout", "-q", "FETCH_HEAD");
    } catch (e) {
      const detail = String((e as { stderr?: string }).stderr ?? (e as Error).message).trim().split("\n").pop();
      throw new SkillError(`skill "${skill.name}": can't fetch ${skill.repo} at ${skill.pin} (${detail}). Fix: check the network, and that the repo and commit exist.`);
    }

    const source = join(clone, skill.path);
    if (!existsSync(join(source, "SKILL.md"))) {
      throw new SkillError(`skill "${skill.name}": no SKILL.md in ${skill.repo}/${skill.path} at ${skill.pin}. Fix: correct \`path\` in module.yaml.`);
    }
    const declared = readFileSync(join(source, "SKILL.md"), "utf8").match(/^name:\s*["']?([^"'\s]+)/m)?.[1];
    if (declared !== skill.name) {
      throw new SkillError(`skill "${skill.name}": its SKILL.md is named "${declared ?? "(none)"}". Fix: use that name, or correct \`path\` in module.yaml.`);
    }
    listFiles(source);

    // Copies must carry their license; many repos keep it only at the root.
    const license = ["LICENSE.txt", "LICENSE", "LICENSE.md"].find((f) => existsSync(join(clone, f)));
    if (license && !existsSync(join(source, "LICENSE.txt"))) cpSync(join(clone, license), join(source, "LICENSE.txt"));

    const target = join(projectDir, SKILLS_DIR, skill.name);
    if (existsSync(target)) {
      return { name: skill.name, pin: skill.pin, status: sameContent(source, target) ? "unchanged" : "conflict" };
    }
    mkdirSync(dirname(target), { recursive: true });
    cpSync(source, target, { recursive: true });
    return { name: skill.name, pin: skill.pin, status: "installed" };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i === -1 ? undefined : args[i + 1];
  };
  const usage = "install-skills --module <module.yaml> --dir <project> [--choices di=koin,database=room]";
  try {
    const moduleFile = value("--module");
    const dir = value("--dir");
    if (!moduleFile) throw new SkillError(`--module is missing. Fix: run ${usage}.`);
    if (!dir || !existsSync(dir)) throw new SkillError(`--dir is missing or doesn't exist. Fix: run ${usage}.`);
    const { module, errors } = loadModule(moduleFile);
    if (!module) throw new SkillError(errors.join("\nerror: "));
    const choices: Record<string, string> = {};
    for (const pair of (value("--choices") ?? "").split(",").filter((p) => p !== "")) {
      const [id, option, ...rest] = pair.split("=");
      if (!id || !option || rest.length > 0) throw new SkillError(`--choices has "${pair}". Fix: write capability=option pairs separated by commas.`);
      choices[id] = option;
    }
    for (const skill of selectSkills(module, choices)) {
      const { status } = installSkill(resolve(dir), skill);
      if (status === "conflict") {
        console.error(`error: ${SKILLS_DIR}/${skill.name} differs from ${skill.repo} at ${skill.pin}; left as it is. Fix: review the difference, then remove the folder and run again to replace it.`);
        process.exitCode = 1;
      } else {
        console.log(`${status}: ${skill.name} (${skill.repo} at ${skill.pin.slice(0, 7)})`);
      }
    }
  } catch (e) {
    console.error(`error: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
