import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { selectSkills } from "./install-skills.ts";
import { applyLayer, collectFragments, copyFiles } from "./merge.ts";
import { loadModule } from "./module.ts";
import { classify, type Tier } from "./risk-tier.ts";

const file = (path: string) => new URL(`../../plugins/${path}`, import.meta.url).pathname;
const { module, errors } = loadModule(file("stack-android/module.yaml"));
const core = parse(readFileSync(file("core/risk.yaml"), "utf8")) as { high: string[]; low: string[] };

describe("stack-android module", () => {
  it("is valid, and its preset matches ADR 0010", () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(module?.presets.recommended, {
      structure: "feature-modules", di: "koin", database: "room", network: "ktor", e2e: "maestro", background: "none",
    });
  });

  it("installs the Koin skill only when Koin is chosen", () => {
    const base = ["android-cli", "navigation-3", "edge-to-edge", "testing-setup"];
    assert.deepEqual(selectSkills(module!, module!.presets.recommended!).map((s) => s.name), [...base, "koin-setup"]);
    assert.deepEqual(selectSkills(module!, { di: "hilt" }).map((s) => s.name), base);
  });

  it("gives real Android paths the expected risk tier", () => {
    const patterns = { high: [...core.high, ...module!.risk.high], low: [...core.low, ...module!.risk.low] };
    const expected: Record<string, Tier> = {
      "app/src/main/AndroidManifest.xml": "high",
      "core/database/src/main/kotlin/com/you/myapp/core/database/NoteDao.kt": "high",
      "app/proguard-rules.pro": "high",
      "build.gradle.kts": "high",
      "feature/login/build.gradle.kts": "high",
      "gradle/libs.versions.toml": "high",
      "feature/login/src/main/kotlin/com/you/myapp/login/LoginScreen.kt": "medium",
      "feature/login/src/test/kotlin/com/you/myapp/login/LoginViewModelTest.kt": "low",
      "app/src/androidTest/kotlin/com/you/myapp/AppTest.kt": "low",
      "app/src/main/res/values/strings.xml": "low",
      "app/src/main/res/values-es/strings.xml": "low",
    };
    for (const [path, tier] of Object.entries(expected)) {
      assert.equal(classify([path], patterns).tier, tier, path);
    }
  });
});

/** A project with the core templates and the Android lines merged in, plus stand-ins for Gradle and ktlint. */
function mergedProject() {
  const vars = { project_name: "App", description: "An app.", stack_label: module!.label, date: "2026-01-01" };
  const project = mkdtempSync(join(tmpdir(), "android-"));
  copyFiles(file("core/templates"), project, vars);
  const apply = () => applyLayer(project, { sourceDir: file("stack-android"), block: "stack-android" }, vars);
  const applied = apply();
  mkdirSync(join(project, ".harness/bin"), { recursive: true });
  copyFileSync(file("core/dist/docs-check.js"), join(project, ".harness/bin/docs-check.js"));
  const script = (path: string, body: string) => {
    writeFileSync(join(project, path), `#!/bin/sh\n${body}\n`);
    chmodSync(join(project, path), 0o755);
  };
  const read = (path: string) => readFileSync(join(project, path), "utf8");
  const run = (command: string, args: string[], path = process.env.PATH) =>
    spawnSync(join(project, command), args, { cwd: project, encoding: "utf8", env: { ...process.env, PATH: path } });
  return { project, apply, applied, script, read, run };
}

describe("stack-android project lines", () => {
  const fragments = collectFragments(file("stack-android"));

  it("fill every slot of the core templates", () => {
    assert.deepEqual(fragments.map((f) => `${f.target}:${f.slot}`).sort(), [
      ".github/workflows/ci.yml:ci-setup",
      "AGENTS.md:ask-first", "AGENTS.md:commands", "AGENTS.md:conventions", "AGENTS.md:map", "AGENTS.md:never",
      "ARCHITECTURE.md:architecture",
      "scripts/check.sh:check",
      "scripts/format.sh:format",
    ]);
  });

  it("stay within the AGENTS.md budget (ADR 0004)", () => {
    const own = fragments
      .filter((f) => f.target === "AGENTS.md")
      .reduce((sum, f) => sum + readFileSync(f.source, "utf8").trimEnd().split("\n").length, 0);
    assert.ok(own <= 25, `the module adds ${own} lines`);
    const total = mergedProject().read("AGENTS.md").trimEnd().split("\n").length;
    assert.ok(total < 100, `merged AGENTS.md has ${total} lines`);
  });

  it("change nothing when merged a second time", () => {
    const { apply, applied } = mergedProject();
    assert.deepEqual(applied.conflicts, []);
    assert.deepEqual(apply(), { written: [], conflicts: [] });
  });

  it("add the JDK to CI before the check runs", () => {
    const ci = parse(mergedProject().read(".github/workflows/ci.yml")) as { jobs: { check: { steps: { uses?: string; run?: string }[] } } };
    assert.deepEqual(ci.jobs.check.steps.map((s) => s.uses?.split("@")[0] ?? s.run), [
      "actions/checkout", "actions/setup-node", "actions/setup-java", "./scripts/check.sh",
    ]);
  });

  it("check.sh runs the fast or full Gradle tasks, and fails when Gradle fails", () => {
    const { script, read, run } = mergedProject();
    script("gradlew", 'echo "$@" >> gradle-calls');
    for (const args of [["--fast"], []]) {
      const result = run("scripts/check.sh", args);
      assert.equal(result.status, 0, result.stdout + result.stderr);
    }
    assert.deepEqual(read("gradle-calls").trim().split("\n"), [
      "--quiet --console=plain detekt test",
      "--quiet --console=plain detekt test lintDebug assembleDebug",
    ]);
    script("gradlew", "exit 1");
    const failed = run("scripts/check.sh", ["--fast"]);
    assert.notEqual(failed.status, 0);
    assert.doesNotMatch(failed.stdout, /^check: ok/m);
  });

  it("format.sh formats only Kotlin files, and never fails", () => {
    const { project, script, read, run } = mergedProject();
    mkdirSync(join(project, "bin"));
    script("bin/ktlint", 'echo "$@" >> ktlint-calls; exit 1');
    for (const name of ["My File.kt", "build.gradle.kts", "notes.md"]) {
      writeFileSync(join(project, name), "");
      assert.equal(run("scripts/format.sh", [name], `${join(project, "bin")}${delimiter}${process.env.PATH}`).status, 0);
    }
    assert.deepEqual(read("ktlint-calls").trim().split("\n"), [
      "--format --log-level=error My File.kt",
      "--format --log-level=error build.gradle.kts",
    ]);
    const without = run("scripts/format.sh", ["build.gradle.kts"], "/usr/bin:/bin");
    assert.equal(without.status, 0);
    assert.match(without.stderr, /ktlint is not installed\. Fix:/);
  });
});
