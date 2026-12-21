import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  fingerprint,
  fingerprintFiles,
  type HarnessRecord,
  parseRecord,
  readRecord,
  RECORD_PATH,
  stringifyRecord,
  writeRecord,
} from "./harness-record.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";

const content = (): Omit<HarnessRecord, "created" | "updated" | "format"> => ({
  stack: { module: "stack-android", version: "0.1.0" },
  preset: "recommended",
  answers: { name: "My App", package_id: "com.you.myapp", min_sdk: "26" },
  choices: { di: "koin", database: "room" },
  layers: [
    { id: "core", version: "0.1.0", permissions: { deny: [], ask: [] }, gitignore: [".agent/scratch/"], files: { "scripts/check.sh": fingerprint("b"), "AGENTS.md": fingerprint("a") } },
    { id: "stack-android", version: "0.1.0", permissions: { deny: ["Read(local.properties)"], ask: [] }, gitignore: ["*.keystore"], files: {} },
  ],
  skills: [{ name: "android-cli", pin: SHA }],
  integrations: [],
});

describe("harness record", () => {
  it("writes then reads back the same record", () => {
    const project = mkdtempSync(join(tmpdir(), "record-"));
    const written = writeRecord(project, content(), "2026-12-21");
    const { record, errors } = readRecord(project);
    assert.deepEqual(errors, []);
    assert.deepEqual(record, written);
    assert.equal(record?.created, "2026-12-21");
  });

  it("writes stable output with a header and sorted file keys", () => {
    const text = stringifyRecord({ format: 1, created: "2026-12-21", updated: "2026-12-21", ...content() });
    assert.ok(text.startsWith("# Written by agent-ready."));
    assert.ok(text.indexOf("AGENTS.md") < text.indexOf("scripts/check.sh"));
    assert.equal(stringifyRecord(parseRecord(text).record!), text);
  });

  it("keeps `created` and moves `updated` on a later write", () => {
    const project = mkdtempSync(join(tmpdir(), "record-"));
    writeRecord(project, content(), "2026-12-21");
    const later = writeRecord(project, { ...content(), preset: "step-by-step" }, "2027-01-05");
    assert.equal(later.created, "2026-12-21");
    assert.equal(later.updated, "2027-01-05");
  });

  it("fingerprints files as they are now and skips missing ones", () => {
    const project = mkdtempSync(join(tmpdir(), "record-"));
    writeFileSync(join(project, "AGENTS.md"), "hello");
    assert.deepEqual(fingerprintFiles(project, ["missing.md", "AGENTS.md"]), { "AGENTS.md": fingerprint("hello") });
    assert.match(fingerprint("hello"), /^[0-9a-f]{64}$/);
  });
});

describe("parseRecord validation", () => {
  const text = () => stringifyRecord({ format: 1, created: "2026-12-21", updated: "2026-12-21", ...content() });

  it("explains a missing stack", () => {
    const { errors } = parseRecord(text().replace("module: stack-android", "module: android"));
    assert.match(errors.join("\n"), /stack\.module: missing or not a stack module name\. Fix:/);
  });

  it("refuses an unknown format version", () => {
    const { errors } = parseRecord(text().replace("format: 1", "format: 2"));
    assert.match(errors.join("\n"), /format: unsupported format 2\. Fix: this agent-ready reads format 1/);
  });

  it("refuses a bad fingerprint", () => {
    const { errors } = parseRecord(text().replace(fingerprint("a"), "abc"));
    assert.match(errors.join("\n"), /layers\[0\]\.files\["AGENTS\.md"\]: not a sha256 fingerprint/);
  });

  it("requires core as the first layer", () => {
    const { errors } = parseRecord(text().replace("id: core", "id: stack-x"));
    assert.match(errors.join("\n"), /first layer is "stack-x"/);
  });

  it("reports a missing file with a fix", () => {
    const { errors } = readRecord(mkdtempSync(join(tmpdir(), "record-")));
    assert.match(errors[0]!, new RegExp(`${RECORD_PATH}: missing\\. Fix:`));
  });

  it("writes only known fields, so stray values (like a key) never land in the file", () => {
    const project = mkdtempSync(join(tmpdir(), "record-"));
    const leaky = { ...content(), supabaseServiceKey: "sk-should-never-appear" } as ReturnType<typeof content>;
    writeRecord(project, leaky, "2026-12-21");
    assert.doesNotMatch(readFileSync(join(project, RECORD_PATH), "utf8"), /sk-should-never-appear|supabaseServiceKey/);
  });
});
