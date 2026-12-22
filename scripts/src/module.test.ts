import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { parse } from "yaml";
import { loadModule, validateModule } from "./module.ts";

const FIXTURE = new URL("./fixtures/stack-example.module.yaml", import.meta.url).pathname;
const PLUGINS = new URL("../../plugins/", import.meta.url).pathname;
const valid = () => parse(readFileSync(FIXTURE, "utf8")) as Record<string, any>;
const errorsFor = (raw: unknown) => validateModule(raw, "m.yaml").errors;

describe("validateModule", () => {
  it("accepts the complete fixture", () => {
    const { module, errors } = loadModule(FIXTURE);
    assert.deepEqual(errors, []);
    assert.equal(module?.name, "stack-example");
    assert.equal(module?.capabilities[0]?.options[0]?.skills?.[0]?.name, "koin-setup");
    assert.deepEqual(module?.presets.recommended, { di: "koin", database: "room" });
  });

  it("explains a preset answer that isn't an option", () => {
    const raw = valid();
    raw.presets.recommended.di = "dagger";
    const errors = errorsFor(raw);
    assert.equal(errors.length, 1);
    assert.match(errors[0]!, /presets\.recommended\.di: "dagger" is not an option of capability "di"\. Fix: use one of koin, hilt\./);
  });

  it("requires the recommended preset to answer every capability", () => {
    const raw = valid();
    delete raw.presets.recommended.database;
    assert.match(errorsFor(raw).join("\n"), /presets\.recommended\.database: missing/);
  });

  it("requires a recommended preset", () => {
    const raw = valid();
    raw.presets = { minimal: raw.presets.recommended };
    assert.match(errorsFor(raw).join("\n"), /presets\.recommended: missing/);
  });

  it("rejects unknown keys, catching typos", () => {
    const raw = valid();
    raw.capabilites = [];
    assert.match(errorsFor(raw).join("\n"), /capabilites: unknown key/);
  });

  it("requires `none` for optional capabilities and forbids it for choices", () => {
    const optional = valid();
    optional.capabilities[1].options = [{ id: "room", label: "Room" }, { id: "sqldelight", label: "SQLDelight" }];
    assert.match(errorsFor(optional).join("\n"), /optional capability without a `none` option/);

    const choice = valid();
    choice.capabilities[0].options.push({ id: "none", label: "None" });
    assert.match(errorsFor(choice).join("\n"), /choice capability with a `none` option/);
  });

  it("sends single-answer capabilities to `fixed`", () => {
    const raw = valid();
    raw.capabilities[0].options = [{ id: "koin", label: "Koin" }];
    raw.presets.recommended.di = "koin";
    assert.match(errorsFor(raw).join("\n"), /belongs under `fixed:`/);
  });

  it("flags unknown variables in the scaffold command", () => {
    const raw = valid();
    raw.scaffold.run.push("--target={{target_sdk}}");
    assert.match(errorsFor(raw).join("\n"), /unknown variable \{\{target_sdk\}\}/);
  });

  it("requires a scaffold for stack modules only", () => {
    const stack = valid();
    delete stack.scaffold;
    assert.match(errorsFor(stack).join("\n"), /scaffold: missing for a stack module/);

    const integration = valid();
    delete integration.scaffold;
    integration.kind = "integration";
    integration.name = "integration-example";
    assert.deepEqual(errorsFor(integration), []);
  });

  it("never lets a module add allow rules", () => {
    const raw = valid();
    raw.permissions.allow = ["Bash(rm *)"];
    assert.match(errorsFor(raw).join("\n"), /modules may only add deny and ask rules/);
  });

  it("requires skills to be pinned to a full commit", () => {
    const raw = valid();
    raw.skills[0].pin = "main";
    assert.match(errorsFor(raw).join("\n"), /"main" is not a full commit SHA/);
  });

  it("requires each skill's repo and folder, and rejects paths that leave the repo", () => {
    const missing = valid();
    delete missing.skills[0].repo;
    assert.match(errorsFor(missing).join("\n"), /skills\[0\]: needs `name`, `repo`, `path` and `pin`/);

    const escaping = valid();
    escaping.skills[0].path = "../outside";
    escaping.skills[0].repo = "https://github.com/example/skills";
    const errors = errorsFor(escaping).join("\n");
    assert.match(errors, /skills\[0\]\.path: "\.\.\/outside" is not a folder inside the repo/);
    assert.match(errors, /skills\[0\]\.repo: .* is not a GitHub repo/);
  });

  it("checks the name matches the kind and the version is semver", () => {
    const raw = valid();
    raw.name = "android";
    raw.version = "1.0";
    const errors = errorsFor(raw).join("\n");
    assert.match(errors, /name: "android" doesn't match its kind/);
    assert.match(errors, /version: "1\.0" is not semver/);
  });

  it("reads risk.high and risk.low, and rejects other tiers", () => {
    assert.deepEqual(loadModule(FIXTURE).module?.risk, { high: ["**/AndroidManifest.xml"], low: ["**/src/test/**"] });
    const raw = valid();
    raw.risk.medium = ["src/**"];
    assert.match(errorsFor(raw).join("\n"), /risk\.medium: unknown tier/);
  });

  it("reports YAML syntax errors with a fix", () => {
    const { errors } = validateModule(undefined, "m.yaml");
    assert.match(errors[0]!, /not a YAML mapping/);
  });
});

describe("modules in this repo", () => {
  const modules = readdirSync(PLUGINS)
    .map((dir) => join(PLUGINS, dir, "module.yaml"))
    .filter((file) => existsSync(file));

  for (const file of modules) {
    it(`${file.slice(PLUGINS.length)} is valid`, () => {
      assert.deepEqual(loadModule(file).errors, []);
    });
  }
});
