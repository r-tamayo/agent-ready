import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { selectSkills } from "./install-skills.ts";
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
