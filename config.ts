import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const CONFIG_FILES = [
  ".editorconfig",
  ".prettierrc",
  ".prettierrc.json",
  ".prettierrc.json5",
  ".prettierrc.yaml",
  ".prettierrc.yml",
  ".prettierrc.toml",
  ".prettierrc.js",
  ".prettierrc.cjs",
  ".prettierrc.mjs",
  ".prettierrc.ts",
  ".prettierrc.cts",
  ".prettierrc.mts",
  "prettier.config.js",
  "prettier.config.cjs",
  "prettier.config.mjs",
  "prettier.config.ts",
  "prettier.config.cts",
  "prettier.config.mts",
  ".oxfmtrc.json",
  ".oxfmtrc.jsonc",
];

function hasFileConfigIn(dir: string): boolean {
  if (CONFIG_FILES.some((name) => existsSync(join(dir, name)))) return true;

  const pkg = join(dir, "package.json");
  if (existsSync(pkg)) {
    try {
      if ("prettier" in JSON.parse(readFileSync(pkg, "utf8"))) return true;
    } catch {
      // A half-typed package.json is not a config.
    }
  }
  return false;
}

function hasBunfigFmtIn(dir: string): boolean {
  try {
    return /^\s*\[fmt\]/m.test(readFileSync(join(dir, "bunfig.toml"), "utf8"));
  } catch {
    return false; // No bunfig.toml here.
  }
}

function anyFolderUp(from: string, found: (dir: string) => boolean): boolean {
  for (let dir = from; ;) {
    if (found(dir)) return true;
    const parent = dirname(dir);
    if (parent === dir) return false;
    dir = parent;
  }
}

/**
 * True when bun fmt, run in `cwd`, would find formatter config for `filePath`.
 *
 * bun looks for .editorconfig, Prettier and oxfmt config from the file's folder
 * upward, but for bunfig.toml from its working directory upward: a bunfig.toml
 * in a folder between the two is never read. A bunfig `[fmt]` section also
 * loses to CLI flags whatever `--config-precedence` says, and
 * `--find-config-path` does not report it, so it has to be found here.
 */
export function hasFormatterConfig(filePath: string, cwd: string): boolean {
  return anyFolderUp(dirname(filePath), hasFileConfigIn) || anyFolderUp(cwd, hasBunfigFmtIn);
}
