import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { parse } from "yaml";
import {
  changedFiles,
  classify,
  formatResult,
  globToRegExp,
  readRiskPatterns,
  readSpecRisk,
  renderRiskFile,
  RiskError,
  writeRiskFile,
} from "./risk-tier.ts";

const SCRIPT = new URL("./risk-tier.ts", import.meta.url).pathname;
const CORE_RISK = new URL("../../plugins/core/risk.yaml", import.meta.url).pathname;

const patterns = {
  high: ["**/AndroidManifest.xml", "**/database/**", ".github/workflows/**"],
  low: ["**/*.md", "**/src/test/**"],
};

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "risk-"));
  execFileSync("git", ["init", "-q"], { cwd: root });
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

const commitAll = (root: string) => {
  execFileSync("git", ["add", "-A"], { cwd: root });
  execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "c"], { cwd: root });
};

describe("globToRegExp", () => {
  const matches = (glob: string, path: string) => globToRegExp(glob).test(path);

  it("** spans any number of folders, including none", () => {
    assert.ok(matches("**/AndroidManifest.xml", "AndroidManifest.xml"));
    assert.ok(matches("**/AndroidManifest.xml", "app/src/main/AndroidManifest.xml"));
    assert.ok(matches("docs/**", "docs/a/b.md"));
    assert.ok(matches("**/database/**", "core/database/src/Dao.kt"));
  });

  it("* and ? stay inside one folder", () => {
    assert.ok(matches("*.md", "README.md"));
    assert.ok(!matches("*.md", "docs/README.md"));
    assert.ok(matches("v?.txt", "v1.txt"));
    assert.ok(!matches("v?.txt", "v10.txt"));
  });

  it("treats dots and other characters literally", () => {
    assert.ok(!matches("a.md", "abmd"));
    assert.ok(matches("libs.versions.toml", "libs.versions.toml"));
  });
});

describe("classify", () => {
  it("is high when any file matches high", () => {
    const r = classify(["README.md", "app/src/main/AndroidManifest.xml"], patterns);
    assert.equal(r.tier, "high");
    assert.deepEqual(r.files[1], { path: "app/src/main/AndroidManifest.xml", tier: "high", pattern: "**/AndroidManifest.xml" });
  });

  it("is low only when every file matches low", () => {
    assert.equal(classify(["README.md", "app/src/test/FooTest.kt"], patterns).tier, "low");
    assert.equal(classify(["README.md", "app/src/main/Foo.kt"], patterns).tier, "medium");
  });

  it("high wins over low for the same file", () => {
    assert.equal(classify(["core/database/README.md"], patterns).tier, "high");
  });

  it("uses the higher of spec and paths", () => {
    assert.equal(classify(["README.md"], patterns, { path: "docs/specs/x.md", tier: "high" }).tier, "high");
    assert.equal(classify(["app/src/main/AndroidManifest.xml"], patterns, { path: "s.md", tier: "low" }).tier, "high");
  });

  it("an empty change is low", () => {
    assert.equal(classify([], patterns).tier, "low");
  });

  it("prints a readable summary", () => {
    const text = formatResult(classify(["app/src/main/AndroidManifest.xml", "Foo.kt"], patterns, { path: "docs/specs/login.md", tier: "medium" }));
    assert.equal(
      text,
      "risk: high\n  app/src/main/AndroidManifest.xml   matches **/AndroidManifest.xml (high)\n  Foo.kt   (medium)\n  spec docs/specs/login.md says: medium",
    );
  });
});

describe("risk.yaml", () => {
  it("renders layers with labels, drops duplicates, and reads back", () => {
    const text = renderRiskFile([
      { id: "core", high: [".github/workflows/**"], low: ["**/*.md"] },
      { id: "stack-android", high: ["**/AndroidManifest.xml", ".github/workflows/**"], low: [] },
    ]);
    assert.match(text, /- "\*\*\/AndroidManifest\.xml" {2}# stack-android/);
    assert.deepEqual(parse(text), { high: [".github/workflows/**", "**/AndroidManifest.xml"], low: ["**/*.md"] });
    const project = mkdtempSync(join(tmpdir(), "risk-"));
    writeRiskFile(project, [{ id: "core", high: ["a"], low: [] }]);
    assert.deepEqual(readRiskPatterns(project), { high: ["a"], low: [] });
  });

  it("reports a missing file with a fix", () => {
    assert.throws(() => readRiskPatterns(mkdtempSync(join(tmpdir(), "risk-"))), (e: Error) =>
      e instanceof RiskError && /\.harness\/risk\.yaml: missing\. Fix:/.test(e.message));
  });

  it("the core patterns file is valid", () => {
    const core = parse(readFileSync(CORE_RISK, "utf8")) as { high: string[]; low: string[] };
    assert.ok(core.high.includes(".github/workflows/**"));
    assert.ok(core.low.includes("**/*.md"));
  });
});

describe("readSpecRisk", () => {
  it("reads risk from front matter or the first lines", () => {
    const dir = mkdtempSync(join(tmpdir(), "spec-"));
    writeFileSync(join(dir, "a.md"), "---\nstatus: approved\nrisk: high\n---\n# A");
    writeFileSync(join(dir, "b.md"), "# B\n\nstatus: draft\n");
    assert.equal(readSpecRisk(join(dir, "a.md")), "high");
    assert.equal(readSpecRisk(join(dir, "b.md")), undefined);
  });
});

describe("changedFiles and the CLI", () => {
  it("lists modified and untracked files against HEAD", () => {
    const root = repo({ "a.md": "a", "b.kt": "b" });
    commitAll(root);
    writeFileSync(join(root, "a.md"), "changed");
    writeFileSync(join(root, "new.kt"), "new");
    assert.deepEqual(changedFiles(root), ["a.md", "new.kt"]);
  });

  it("works in a repo with no commits", () => {
    const root = repo({ "a.md": "a" });
    assert.deepEqual(changedFiles(root), ["a.md"]);
  });

  it("prints JSON and never fails, falling back to high when it can't compute", () => {
    const root = repo({ "app/src/main/AndroidManifest.xml": "<manifest/>" });
    writeRiskFile(root, [{ id: "core", high: ["**/AndroidManifest.xml"], low: [] }]);
    const out = JSON.parse(execFileSync("node", [SCRIPT, "--dir", root, "--json"], { encoding: "utf8" }));
    assert.equal(out.tier, "high");

    const broken = repo({ "x.kt": "x" });
    const fallback = JSON.parse(execFileSync("node", [SCRIPT, "--dir", broken, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
    assert.equal(fallback.tier, "high");
    assert.match(fallback.error, /risk\.yaml: missing/);
  });
});
