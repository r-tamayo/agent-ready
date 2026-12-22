import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { installSkill, selectSkills, SkillError } from "./install-skills.ts";
import { loadModule } from "./module.ts";

const FIXTURE = new URL("./fixtures/stack-example.module.yaml", import.meta.url).pathname;
const temp = () => mkdtempSync(join(tmpdir(), "skills-"));

/** A local stand-in for a skills repo on GitHub. */
function skillRepo() {
  const root = temp();
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "uploadpack.allowAnySHA1InWant", "true"); // GitHub allows this too
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  const commit = () => {
    git("add", "-A");
    git("commit", "-qm", "c");
    return git("rev-parse", "HEAD");
  };
  write("LICENSE", "license text");
  write("nav/my-skill/SKILL.md", "---\nname: my-skill\n---\nversion one");
  write("nav/my-skill/references/deep/guide.md", "guide");
  write("nav/other/SKILL.md", "---\nname: other\n---\n");
  return { root, write, commit, remote: () => root };
}

const skill = (pin: string, over = {}) => ({ name: "my-skill", repo: "example/skills", path: "nav/my-skill", pin, ...over });

describe("installSkill", () => {
  it("copies the whole folder at the pinned commit, not the latest", () => {
    const repo = skillRepo();
    const pin = repo.commit();
    repo.write("nav/my-skill/SKILL.md", "---\nname: my-skill\n---\nversion two");
    repo.commit();
    const project = temp();
    assert.equal(installSkill(project, skill(pin), repo.remote).status, "installed");
    const installed = join(project, ".claude/skills/my-skill");
    assert.match(readFileSync(join(installed, "SKILL.md"), "utf8"), /version one/);
    assert.equal(readFileSync(join(installed, "references/deep/guide.md"), "utf8"), "guide");
    assert.equal(readFileSync(join(installed, "LICENSE.txt"), "utf8"), "license text");
    assert.ok(!existsSync(join(project, ".claude/skills/other")));
  });

  it("is repeatable, and never overwrites a skill that differs", () => {
    const repo = skillRepo();
    const pin = repo.commit();
    const project = temp();
    installSkill(project, skill(pin), repo.remote);
    assert.equal(installSkill(project, skill(pin), repo.remote).status, "unchanged");
    const file = join(project, ".claude/skills/my-skill/SKILL.md");
    writeFileSync(file, "edited");
    assert.equal(installSkill(project, skill(pin), repo.remote).status, "conflict");
    assert.equal(readFileSync(file, "utf8"), "edited");
  });

  it("explains a commit, folder or name that doesn't match", () => {
    const repo = skillRepo();
    const pin = repo.commit();
    const project = temp();
    const fails = (s: ReturnType<typeof skill>, message: RegExp) =>
      assert.throws(() => installSkill(project, s, repo.remote), (e: Error) => e instanceof SkillError && message.test(e.message));
    fails(skill("0".repeat(40)), /can't fetch example\/skills at 0{40}.*Fix:/);
    fails(skill(pin, { path: "nav/missing" }), /no SKILL\.md in example\/skills\/nav\/missing/);
    fails(skill(pin, { path: "nav/other" }), /its SKILL\.md is named "other"/);
    assert.ok(!existsSync(join(project, ".claude")));
  });

  it("refuses skills that contain links", () => {
    const repo = skillRepo();
    symlinkSync("/etc/hosts", join(repo.root, "nav/my-skill/hosts"));
    const pin = repo.commit();
    assert.throws(() => installSkill(temp(), skill(pin), repo.remote), /hosts is a symbolic link/);
    rmSync(repo.root, { recursive: true });
  });
});

describe("selectSkills", () => {
  const module = loadModule(FIXTURE).module!;
  const names = (choices: Record<string, string>) => selectSkills(module, choices).map((s) => s.name);

  it("adds a chosen option's skills to the module's own", () => {
    assert.deepEqual(names({ di: "koin" }), ["example-cli", "koin-setup"]);
    assert.deepEqual(names({ di: "hilt" }), ["example-cli"]);
  });

  it("explains unknown capabilities and options", () => {
    assert.throws(() => names({ dii: "koin" }), /"dii" is not a capability.*Fix: use one of di, database/);
    assert.throws(() => names({ di: "dagger" }), /"dagger" is not an option of "di"/);
  });
});
