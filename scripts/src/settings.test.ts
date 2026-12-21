import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { applyGitignore, applyPermissions, mergeGitignore, mergePermissions, SettingsError } from "./settings.ts";

const base = () => ({
  hooks: { Stop: [] },
  permissions: { allow: ["Bash(npm test)"], deny: ["Read(.env)"], ask: ["Bash(git push *)"] },
});

describe("mergePermissions", () => {
  it("adds module rules in order and reports what each source added", () => {
    const { settings, added } = mergePermissions(base(), [
      { source: "stack-android", deny: ["Read(local.properties)", "Read(.env)"], ask: [] },
      { source: "stack-android/room", deny: [], ask: ["Edit(**/database/migrations/**)"] },
    ]);
    const permissions = settings.permissions as Record<string, string[]>;
    assert.deepEqual(permissions.deny, ["Read(.env)", "Read(local.properties)"]);
    assert.deepEqual(permissions.ask, ["Bash(git push *)", "Edit(**/database/migrations/**)"]);
    assert.deepEqual(added, {
      "stack-android": { deny: ["Read(local.properties)"], ask: [] },
      "stack-android/room": { deny: [], ask: ["Edit(**/database/migrations/**)"] },
    });
  });

  it("never touches allow, other keys or the input object", () => {
    const input = base();
    const { settings } = mergePermissions(input, [{ source: "m", deny: ["Bash(x)"], ask: [] }]);
    assert.deepEqual((settings.permissions as Record<string, string[]>).allow, ["Bash(npm test)"]);
    assert.deepEqual(settings.hooks, { Stop: [] });
    assert.deepEqual(input.permissions.deny, ["Read(.env)"]);
  });

  it("does not ask for a rule that is already denied", () => {
    const { added } = mergePermissions(base(), [{ source: "m", deny: [], ask: ["Read(.env)"] }]);
    assert.deepEqual(added.m, { deny: [], ask: [] });
  });

  it("creates the permissions lists when missing", () => {
    const { settings } = mergePermissions({}, [{ source: "m", deny: ["Bash(x)"], ask: ["Bash(y)"] }]);
    assert.deepEqual(settings.permissions, { deny: ["Bash(x)"], ask: ["Bash(y)"] });
  });

  it("explains a malformed permissions block", () => {
    assert.throws(() => mergePermissions({ permissions: { deny: "Read(.env)" } }, []), (e: Error) =>
      e instanceof SettingsError && /"permissions\.deny" is not a list\. Fix:/.test(e.message));
  });
});

describe("applyPermissions", () => {
  it("rewrites settings.json as 2-space JSON and is idempotent", () => {
    const project = mkdtempSync(join(tmpdir(), "settings-"));
    mkdirSync(join(project, ".claude"));
    writeFileSync(join(project, ".claude/settings.json"), JSON.stringify(base()));
    const additions = [{ source: "m", deny: ["Read(local.properties)"], ask: [] }];
    applyPermissions(project, additions);
    const once = readFileSync(join(project, ".claude/settings.json"), "utf8");
    assert.match(once, /^\{\n {2}"hooks"/);
    assert.deepEqual(applyPermissions(project, additions), { m: { deny: [], ask: [] } });
    assert.equal(readFileSync(join(project, ".claude/settings.json"), "utf8"), once);
  });
});

describe("mergeGitignore", () => {
  const scaffolded = "*.iml\n.gradle\n/local.properties\n/build\n";

  it("appends one marked block, skipping entries the file already has", () => {
    const out = mergeGitignore(scaffolded, [".agent/scratch/", "local.properties", "*.keystore"]);
    assert.equal(out, `${scaffolded}\n# agent-ready:begin\n.agent/scratch/\n*.keystore\n# agent-ready:end\n`);
  });

  it("rebuilds the block and is idempotent", () => {
    const once = mergeGitignore(scaffolded, [".agent/scratch/"]);
    assert.equal(mergeGitignore(once, [".agent/scratch/"]), once);
    const changed = mergeGitignore(once, [".agent/scratch/", "*.jks"]);
    assert.equal((changed.match(/agent-ready:begin/g) ?? []).length, 1);
    assert.match(changed, /\.agent\/scratch\/\n\*\.jks\n# agent-ready:end\n$/);
  });

  it("keeps the developer's own lines, even ones added after the block", () => {
    const once = mergeGitignore(scaffolded, [".agent/scratch/"]) + "my-notes.txt\n";
    assert.match(mergeGitignore(once, [".agent/scratch/"]), /my-notes\.txt/);
  });

  it("drops the block when nothing is left to add", () => {
    const once = mergeGitignore(scaffolded, [".agent/scratch/"]);
    assert.equal(mergeGitignore(once, []), scaffolded);
  });

  it("creates content for a missing file", () => {
    assert.equal(mergeGitignore(null, [".agent/scratch/"]), "# agent-ready:begin\n.agent/scratch/\n# agent-ready:end\n");
  });
});

describe("applyGitignore", () => {
  it("creates .gitignore when the project has none", () => {
    const project = mkdtempSync(join(tmpdir(), "gitignore-"));
    applyGitignore(project, [".agent/scratch/"]);
    assert.ok(existsSync(join(project, ".gitignore")));
  });
});
