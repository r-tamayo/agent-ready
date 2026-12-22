import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { collectSteps, parseStep, SPEC_PATH, writeFoundation } from "./foundation.ts";
import { copyFiles } from "./merge.ts";
import { loadModule } from "./module.ts";

const file = (path: string) => new URL(`../../plugins/${path}`, import.meta.url).pathname;
const android = loadModule(file("stack-android/module.yaml")).module!;
const recommended = android.presets.recommended!;
const frame = readFileSync(file("core/foundation.md"), "utf8");

function project() {
  const dir = mkdtempSync(join(tmpdir(), "foundation-"));
  copyFiles(file("core/templates"), dir, { project_name: "App", description: "An app.", stack_label: "Android", date: "2026-01-01" });
  return dir;
}
const steps = (choices = recommended) => collectSteps(file("stack-android"), android, choices);

describe("foundation spec", () => {
  it("has one numbered step per recommended choice, in order", () => {
    const dir = project();
    writeFoundation(dir, frame, steps(), android.label);
    const spec = readFileSync(join(dir, SPEC_PATH), "utf8");
    assert.match(spec, /^---\nstatus: draft\nrisk: high\n---\n/);
    assert.deepEqual(spec.match(/^### .+$/gm), [
      "### 1. Quality tools and current versions", "### 2. Feature modules", "### 3. Dependency injection with Koin",
      "### 4. Database with Room 3", "### 5. Network with Ktor", "### 6. End-to-end flow with Maestro",
    ]);
    assert.doesNotMatch(spec, /\{\{|Hilt|Retrofit|SQLDelight/);
  });

  it("swaps steps for other choices and skips none", () => {
    const titles = steps({ ...recommended, structure: "single-module", di: "hilt", database: "none", network: "none", background: "workmanager" }).map((s) => s.title);
    assert.deepEqual(titles, [
      "Quality tools and current versions", "Package structure", "Dependency injection with Hilt",
      "End-to-end flow with Maestro", "Background work with WorkManager",
    ]);
  });

  it("has a step for every Android option", () => {
    for (const { id } of android.capabilities.flatMap((c) => c.options).filter((o) => o.id !== "none")) {
      assert.ok(existsSync(file(`stack-android/options/${id}/foundation.md`)), id);
    }
  });

  it("is listed in the specs index and passes the docs check", () => {
    const dir = project();
    assert.deepEqual(writeFoundation(dir, frame, steps(), android.label), [SPEC_PATH, "docs/specs/index.md"]);
    assert.match(readFileSync(join(dir, "docs/specs/index.md"), "utf8"), /\|---\|---\|---\|\n\| \[foundation\]\(foundation\.md\) \| draft \| high \|\n$/);
    const check = spawnSync(process.execPath, [file("core/dist/docs-check.js")], { cwd: dir, encoding: "utf8" });
    assert.equal(check.status, 0, check.stdout + check.stderr);
  });

  it("never changes a spec that exists", () => {
    const dir = project();
    writeFoundation(dir, frame, steps(), android.label);
    writeFileSync(join(dir, SPEC_PATH), "ticked");
    const index = readFileSync(join(dir, "docs/specs/index.md"), "utf8");
    assert.deepEqual(writeFoundation(dir, frame, steps(), android.label), []);
    assert.equal(readFileSync(join(dir, SPEC_PATH), "utf8"), "ticked");
    assert.equal(readFileSync(join(dir, "docs/specs/index.md"), "utf8"), index);
  });

  it("rejects a step without acceptance items", () => {
    for (const text of ["# T\n\nbody\n", "# T\n\nbody\n\n## Done when\nit works\n", "body\n\n## Done when\n- [ ] x\n"]) {
      assert.throws(() => parseStep(text, "x.md"), /x\.md: not a foundation step\. Fix:/);
    }
  });
});
