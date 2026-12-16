import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hasFormatterConfig } from "./config";

let root: string;
let file: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "bun-fmt-"));
  mkdirSync(join(root, "app", "deep"), { recursive: true });
  file = join(root, "app", "deep", "a.ts");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

// The temp folder's parents may hold real config (a home .editorconfig), so
// "no config" is asserted only when the machine itself has none above tmpdir.
const machineHasConfig = hasFormatterConfig(join(tmpdir(), "x.ts"), tmpdir());

test.skipIf(machineHasConfig)("no config anywhere", () => {
  expect(hasFormatterConfig(file, root)).toBe(false);
});

test.skipIf(machineHasConfig)("bunfig.toml without [fmt] does not count", () => {
  writeFileSync(join(root, "bunfig.toml"), "[install]\nminimumReleaseAge = 1\n");
  expect(hasFormatterConfig(file, root)).toBe(false);
});

test.skipIf(machineHasConfig)("package.json without prettier key does not count", () => {
  writeFileSync(join(root, "package.json"), '{"name":"x"}');
  expect(hasFormatterConfig(file, root)).toBe(false);
});

test("bunfig.toml with [fmt] in the working directory counts", () => {
  writeFileSync(join(root, "bunfig.toml"), "[install]\n\n[fmt]\nuseTabs = false\n");
  expect(hasFormatterConfig(file, root)).toBe(true);
});

test("bunfig.toml with [fmt] above the working directory counts", () => {
  writeFileSync(join(root, "bunfig.toml"), "[fmt]\nuseTabs = false\n");
  expect(hasFormatterConfig(file, join(root, "app"))).toBe(true);
});

// bun reads bunfig.toml from its working directory upward, so one that sits
// between the working directory and the file is never applied.
test.skipIf(machineHasConfig)(
  "bunfig.toml with [fmt] below the working directory does not count",
  () => {
    writeFileSync(join(root, "app", "bunfig.toml"), "[fmt]\nuseTabs = false\n");
    expect(hasFormatterConfig(file, root)).toBe(false);
  },
);

test("package.json prettier key counts", () => {
  writeFileSync(join(root, "app", "package.json"), '{"prettier":{"semi":false}}');
  expect(hasFormatterConfig(file, root)).toBe(true);
});

test.each([".editorconfig", ".prettierrc", "prettier.config.mjs", ".oxfmtrc.json"])(
  "%s counts",
  (name) => {
    writeFileSync(join(root, "app", "deep", name), "");
    expect(hasFormatterConfig(file, root)).toBe(true);
  },
);
