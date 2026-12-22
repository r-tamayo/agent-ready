// Static checks on the marketplace, plugins and project templates (ADR 0015, layer 2).

import assert from "node:assert/strict";
import { accessSync, constants, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { copyFiles } from "./merge.ts";
import { readEntries } from "./settings.ts";
import { writeRiskFile } from "./risk-tier.ts";
import { execFileSync, spawnSync } from "node:child_process";

const ROOT = new URL("../../", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const readJson = (path: string) => JSON.parse(read(path)) as Record<string, unknown>;
const TEMPLATES = "plugins/core/templates";

interface MarketplaceEntry {
  name: string;
  source: string;
}

describe("marketplace", () => {
  const marketplace = readJson(".claude-plugin/marketplace.json") as { name: string; plugins: MarketplaceEntry[] };

  it("is named agent-ready", () => assert.equal(marketplace.name, "agent-ready"));

  for (const entry of marketplace.plugins) {
    it(`plugin "${entry.name}" has a manifest with the same name and a semver version`, () => {
      assert.match(entry.source, /^\.\/plugins\/[a-z0-9-]+$/, "relative ./plugins/<name> source");
      const manifest = readJson(join(entry.source, ".claude-plugin/plugin.json"));
      assert.equal(manifest.name, entry.name);
      assert.match(String(manifest.version), /^\d+\.\d+\.\d+$/);
    });
  }
});

describe("reviewer agent", () => {
  it("is read-only", () => {
    const frontmatter = read("plugins/core/agents/reviewer.md").split("---")[1] ?? "";
    const tools = frontmatter.match(/^tools:\s*(.+)$/m)?.[1]?.split(",").map((t) => t.trim());
    assert.deepEqual(tools, ["Read", "Grep", "Glob"]);
  });
});

describe("project templates", () => {
  const slots: Record<string, string[]> = {
    "AGENTS.md": ["commands", "map", "never", "ask-first", "conventions"],
    "ARCHITECTURE.md": ["architecture"],
    "scripts/check.sh": ["check"],
    "scripts/format.sh": ["format"],
    ".github/workflows/ci.yml": ["ci-setup"],
  };

  for (const [file, expected] of Object.entries(slots)) {
    it(`${file} has exactly the slots ${expected.join(", ")}`, () => {
      const found = [...read(join(TEMPLATES, file)).matchAll(/agent-ready:slot ([a-z-]+)/g)].map((m) => m[1]);
      assert.deepEqual(found, expected);
    });
  }

  it("core AGENTS.md stays within its budget (≤ 45 lines, leaving room for modules)", () => {
    const lines = read(join(TEMPLATES, "AGENTS.md")).trimEnd().split("\n").length;
    assert.ok(lines <= 45, `core AGENTS.md has ${lines} lines`);
  });

  it("settings.json parses and wires both hooks to existing scripts", () => {
    const settings = readJson(join(TEMPLATES, ".claude/settings.json")) as {
      hooks: Record<string, { hooks: { command: string }[] }[]>;
    };
    for (const event of ["PostToolUse", "Stop"]) {
      const command = settings.hooks[event]?.[0]?.hooks[0]?.command ?? "";
      const script = command.replace(/^"\$CLAUDE_PROJECT_DIR"\//, "");
      assert.ok(existsSync(join(ROOT, TEMPLATES, script)), `${event} hook script ${script} exists`);
    }
  });

  for (const script of [
    "scripts/check.sh",
    "scripts/format.sh",
    ".harness/hooks/format-on-edit.sh",
    ".harness/hooks/stop-until-green.sh",
  ]) {
    it(`${script} is executable`, () => {
      assert.doesNotThrow(() => accessSync(join(ROOT, TEMPLATES, script), constants.X_OK));
    });
  }
});

describe("core template variables", () => {
  it("templates use only the variables /new-project provides", () => {
    const vars = { project_name: "App", description: "An app.", stack_label: "Android", date: "2026-01-01" };
    const project = mkdtempSync(join(tmpdir(), "core-templates-"));
    assert.doesNotThrow(() => copyFiles(join(ROOT, TEMPLATES), project, vars));
  });
});

describe("bundles", () => {
  for (const name of ["docs-check", "risk-tier", "install-skills"]) {
    it(`${name} bundle exists`, () => {
      assert.ok(existsSync(join(ROOT, `plugins/core/dist/${name}.js`)), "run npm run build");
    });
  }

  it("install-skills bundle runs on its own", () => {
    const result = spawnSync("node", [join(ROOT, "plugins/core/dist/install-skills.js")], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /error: --module is missing\. Fix:/);
  });

  it("docs-check bundle runs on its own", () => {
    const project = mkdtempSync(join(tmpdir(), "bundle-"));
    const out = execFileSync("node", [join(ROOT, "plugins/core/dist/docs-check.js"), project], { encoding: "utf8" });
    assert.match(out, /docs check: ok/);
  });

  it("risk-tier bundle runs on its own", () => {
    const project = mkdtempSync(join(tmpdir(), "bundle-"));
    execFileSync("git", ["init", "-q"], { cwd: project });
    writeRiskFile(project, [{ id: "core", high: [".github/workflows/**"], low: ["**/*.md"] }]);
    const out = execFileSync("node", [join(ROOT, "plugins/core/dist/risk-tier.js"), "--dir", project, "--json"], { encoding: "utf8" });
    // The new risk.yaml itself is the only change, and it matches neither list: medium.
    assert.deepEqual(JSON.parse(out), { tier: "medium", files: [{ path: ".harness/risk.yaml", tier: "medium" }] });
  });
});

describe("core gitignore entries", () => {
  it("lists .agent/scratch/ and lives outside templates/", () => {
    assert.deepEqual(readEntries(join(ROOT, "plugins/core/gitignore-entries")), [".agent/scratch/"]);
    assert.ok(!existsSync(join(ROOT, TEMPLATES, "gitignore")));
  });
});
