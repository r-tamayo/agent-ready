import assert from "node:assert/strict";
import { accessSync, constants, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { applyBlock, applyLayer, collectFragments, copyFiles, MergeError, removeBlock, render } from "./merge.ts";

function tree(files: Record<string, string>, executable: string[] = []): string {
  const root = mkdtempSync(join(tmpdir(), "merge-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content, { mode: executable.includes(path) ? 0o755 : 0o644 });
  }
  return root;
}

const AGENTS = "## Conventions\n\n<!-- agent-ready:slot conventions -->\n\n## Gotchas\n";

describe("render", () => {
  it("fills variables, with or without spaces", () => {
    assert.equal(render("{{name}} / {{ package_id }}", { name: "App", package_id: "com.x" }, "f"), "App / com.x");
  });

  it("leaves GitHub Actions expressions alone", () => {
    assert.equal(render("token: ${{ secrets.TOKEN }} name: {{name}}", { name: "App" }, "ci.yml"), "token: ${{ secrets.TOKEN }} name: App");
  });

  it("fails on unknown variables instead of leaving them as text", () => {
    assert.throws(() => render("{{nope}}", { name: "App" }, "AGENTS.md"), (e: Error) =>
      e instanceof MergeError && /AGENTS\.md: unknown variable \{\{nope\}\}\. Fix: use one of name/.test(e.message));
  });
});

describe("applyBlock", () => {
  it("inserts a Markdown block after the slot", () => {
    const out = applyBlock(AGENTS, "AGENTS.md", "conventions", "stack-android", "- Use StateFlow.\n");
    assert.equal(
      out,
      "## Conventions\n\n<!-- agent-ready:slot conventions -->\n" +
        "<!-- agent-ready:stack-android:conventions:begin -->\n- Use StateFlow.\n<!-- agent-ready:stack-android:conventions:end -->\n" +
        "\n## Gotchas\n",
    );
  });

  it("keeps blocks in the order they were applied", () => {
    let out = applyBlock(AGENTS, "AGENTS.md", "conventions", "stack-android", "- A");
    out = applyBlock(out, "AGENTS.md", "conventions", "stack-android/koin", "- B");
    assert.ok(out.indexOf("- A") < out.indexOf("- B"));
    assert.ok(out.indexOf("stack-android:conventions:end") < out.indexOf("stack-android/koin:conventions:begin"));
  });

  it("is idempotent and replaces a block in place", () => {
    const once = applyBlock(AGENTS, "AGENTS.md", "conventions", "m", "- A");
    assert.equal(applyBlock(once, "AGENTS.md", "conventions", "m", "- A"), once);
    const replaced = applyBlock(once, "AGENTS.md", "conventions", "m", "- B");
    assert.ok(replaced.includes("- B") && !replaced.includes("- A"));
  });

  it("never touches text outside the markers", () => {
    const edited = applyBlock(AGENTS, "AGENTS.md", "conventions", "m", "- A").replace("## Gotchas\n", "## Gotchas\n- my own note\n");
    const updated = applyBlock(edited, "AGENTS.md", "conventions", "m", "- B");
    assert.ok(updated.includes("- my own note"));
  });

  it("uses # comments and the slot's indentation in YAML", () => {
    const ci = "    steps:\n      # agent-ready:slot ci-setup\n      - run: ./scripts/check.sh\n";
    const out = applyBlock(ci, ".github/workflows/ci.yml", "ci-setup", "stack-android", "- uses: actions/setup-java@v4\n  with:\n    java-version: 17");
    assert.equal(
      out,
      "    steps:\n      # agent-ready:slot ci-setup\n" +
        "      # agent-ready:stack-android:ci-setup:begin\n" +
        "      - uses: actions/setup-java@v4\n        with:\n          java-version: 17\n" +
        "      # agent-ready:stack-android:ci-setup:end\n" +
        "      - run: ./scripts/check.sh\n",
    );
  });

  it("uses # comments in shell scripts", () => {
    const out = applyBlock("# agent-ready:slot check\n", "scripts/check.sh", "check", "stack-android", "./gradlew test");
    assert.match(out, /# agent-ready:stack-android:check:begin\n\.\/gradlew test\n# agent-ready:stack-android:check:end/);
  });

  it("stops when the slot is missing, with the fix", () => {
    assert.throws(() => applyBlock("# no slot\n", "AGENTS.md", "conventions", "m", "- A"), (e: Error) =>
      e instanceof MergeError && /AGENTS\.md: slot "conventions" not found\. Fix: restore the line/.test(e.message));
  });

  it("does not confuse slots that share a prefix", () => {
    const text = "<!-- agent-ready:slot ask-first -->\n<!-- agent-ready:slot ask -->\n";
    const out = applyBlock(text, "AGENTS.md", "ask", "m", "- A");
    assert.ok(out.indexOf("- A") > out.indexOf("slot ask -->"));
  });

  it("removes a block, and an empty body removes it too", () => {
    const once = applyBlock(AGENTS, "AGENTS.md", "conventions", "m", "- A");
    assert.equal(removeBlock(once, "conventions", "m"), AGENTS);
    assert.equal(applyBlock(once, "AGENTS.md", "conventions", "m", ""), AGENTS);
  });
});

describe("collectFragments", () => {
  it("reads target file and slot from the path", () => {
    const dir = tree({
      "fragments/AGENTS.md/conventions.md": "- A",
      "fragments/scripts/check.sh/check.sh": "./gradlew test",
      "fragments/.github/workflows/ci.yml/ci-setup.yml": "- uses: x",
    });
    const found = collectFragments(dir).map(({ target, slot }) => `${target}#${slot}`);
    assert.deepEqual(found.sort(), [".github/workflows/ci.yml#ci-setup", "AGENTS.md#conventions", "scripts/check.sh#check"]);
  });
});

describe("copyFiles and applyLayer", () => {
  it("copies files with variables and keeps the executable bit", () => {
    const source = tree({ "files/scripts/run.sh": "echo {{name}}" }, ["files/scripts/run.sh"]);
    const project = tree({});
    const result = copyFiles(join(source, "files"), project, { name: "App" });
    assert.deepEqual(result, { written: ["scripts/run.sh"], conflicts: [] });
    assert.equal(readFileSync(join(project, "scripts/run.sh"), "utf8"), "echo App");
    assert.doesNotThrow(() => accessSync(join(project, "scripts/run.sh"), constants.X_OK));
  });

  it("never overwrites a different existing file; the proposal goes to scratch", () => {
    const source = tree({ "files/detekt.yml": "new" });
    const project = tree({ "detekt.yml": "mine" });
    const result = copyFiles(join(source, "files"), project, {});
    assert.equal(readFileSync(join(project, "detekt.yml"), "utf8"), "mine");
    assert.deepEqual(result.conflicts, [{ path: "detekt.yml", proposed: ".agent/scratch/agent-ready/proposed/detekt.yml" }]);
    assert.equal(readFileSync(join(project, result.conflicts[0]!.proposed), "utf8"), "new");
  });

  it("applies files then fragments, and applying twice changes nothing", () => {
    const layer = tree({
      "files/.harness/failure-modes/stack-android.md": "# Android failure modes",
      "fragments/AGENTS.md/conventions.md": "- Package: {{package_id}}",
    });
    const project = tree({ "AGENTS.md": AGENTS });
    const first = applyLayer(project, { sourceDir: layer, block: "stack-android" }, { package_id: "com.x" });
    assert.deepEqual(first.written.sort(), [".harness/failure-modes/stack-android.md", "AGENTS.md"]);
    assert.match(readFileSync(join(project, "AGENTS.md"), "utf8"), /- Package: com\.x/);
    const second = applyLayer(project, { sourceDir: layer, block: "stack-android" }, { package_id: "com.x" });
    assert.deepEqual(second, { written: [], conflicts: [] });
  });

  it("stops when a fragment targets a file the project doesn't have", () => {
    const layer = tree({ "fragments/ARCHITECTURE.md/architecture.md": "x" });
    assert.throws(() => applyLayer(tree({}), { sourceDir: layer, block: "m" }, {}), (e: Error) =>
      e instanceof MergeError && /target ARCHITECTURE\.md does not exist/.test(e.message));
  });
});
