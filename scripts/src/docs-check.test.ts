import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { AGENTS_MD_MAX_LINES, AGENTS_MD_WARN_LINES, checkDocs, extractLinks, resolveLink } from "./docs-check.ts";

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "docs-check-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

describe("extractLinks", () => {
  it("finds inline, image and reference links with line numbers", () => {
    const links = extractLinks("see [a](a.md)\n![img](pic.png)\n[ref]: docs/b.md");
    assert.deepEqual(links, [
      { target: "a.md", line: 1 },
      { target: "pic.png", line: 2 },
      { target: "docs/b.md", line: 3 },
    ]);
  });

  it("ignores links in code fences and inline code", () => {
    const links = extractLinks("```\n[x](x.md)\n```\n`[y](y.md)` and [z](z.md)");
    assert.deepEqual(links, [{ target: "z.md", line: 4 }]);
  });
});

describe("resolveLink", () => {
  it("skips external links and anchors", () => {
    assert.equal(resolveLink("README.md", "https://example.com", "/r"), null);
    assert.equal(resolveLink("README.md", "mailto:a@b.c", "/r"), null);
    assert.equal(resolveLink("README.md", "#section", "/r"), null);
  });

  it("resolves relative to the linking file and strips anchors", () => {
    assert.equal(resolveLink("docs/decisions/index.md", "../research/x.md#part", "/r"), "docs/research/x.md");
  });
});

describe("checkDocs", () => {
  it("passes a consistent tree", () => {
    const root = repo({
      "AGENTS.md": "[map](docs/index.md)",
      "docs/index.md": "[specs](specs/index.md) [decisions](decisions/)",
      "docs/specs/index.md": "[login](login.md)",
      "docs/specs/login.md": "# Login",
      "docs/decisions/index.md": "[0001](0001-x.md)",
      "docs/decisions/0001-x.md": "# X",
    });
    assert.deepEqual(checkDocs(root), { errors: [], warnings: [] });
  });

  it("reports broken links with file and line", () => {
    const root = repo({ "README.md": "ok\n[gone](missing.md)" });
    const { errors } = checkDocs(root);
    assert.equal(errors.length, 1);
    assert.equal(errors[0]!.file, "README.md");
    assert.equal(errors[0]!.line, 2);
    assert.match(errors[0]!.message, /broken link "missing.md"/);
  });

  it("reports docs files not reachable from docs/index.md", () => {
    const root = repo({ "docs/index.md": "# Docs", "docs/orphan.md": "# Orphan" });
    const { errors } = checkDocs(root);
    assert.deepEqual(errors.map((e) => e.file), ["docs/orphan.md"]);
  });

  it("requires docs/index.md when docs/ has files", () => {
    const root = repo({ "docs/a.md": "# A" });
    const files = checkDocs(root).errors.map((e) => e.file);
    assert.ok(files.includes("docs/index.md"));
  });

  it("warns and then fails on the AGENTS.md line budget", () => {
    const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i}`).join("\n");
    assert.equal(checkDocs(repo({ "AGENTS.md": lines(AGENTS_MD_WARN_LINES - 1) })).warnings.length, 0);
    assert.equal(checkDocs(repo({ "AGENTS.md": lines(AGENTS_MD_WARN_LINES) })).warnings.length, 1);
    assert.equal(checkDocs(repo({ "AGENTS.md": lines(AGENTS_MD_MAX_LINES + 1) })).errors.length, 1);
  });

  it("ignores node_modules", () => {
    const root = repo({ "node_modules/pkg/README.md": "[x](nope.md)" });
    assert.deepEqual(checkDocs(root).errors, []);
  });
});
