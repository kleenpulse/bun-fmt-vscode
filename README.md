# bun fmt for VS Code

Format on save with [`bun fmt`](https://bun.com/docs/format) instead of Prettier. Works in VS Code and its forks (Cursor, Antigravity).

This is an unofficial extension. It is not made by or affiliated with Oven, the company behind Bun.

## Why

`bun fmt` is built into Bun, so a project needs no `prettier` dependency and no plugin install to get formatted. It reads the config you already have:

- `bunfig.toml` `[fmt]`
- `.editorconfig`
- a Prettier config (`.prettierrc`, `prettier.config.js`, the `prettier` key in `package.json`)
- an oxfmt config (`.oxfmtrc.json`)

It also skips whatever `.gitignore` and `.prettierignore` tell it to skip.

`bun fmt` has no language server (`--lsp` is not supported), so this extension pipes each document through `bun fmt --stdin-filepath <file>` and applies the result.

## Requirements

- A version of Bun that has the `bun fmt` command, on your `PATH`. Tested with Bun 1.4.5.
- VS Code 1.80 or newer, or a fork of it.

## Install

The extension is not on the Marketplace. Download `bun-fmt-<version>.vsix` from the [latest release](https://github.com/kleenpulse/bun-fmt-vscode/releases/latest), then:

```sh
code --install-extension bun-fmt-0.1.0.vsix
```

For a fork, use its own command in place of `code` (for example `cursor`).

Then make it the formatter in your settings:

```jsonc
"editor.formatOnSave": true,
"editor.defaultFormatter": "vxrcel.bun-fmt",
"[typescript]": { "editor.defaultFormatter": "vxrcel.bun-fmt" },
```

A language-specific `editor.defaultFormatter` wins over the general one, so check for old `[typescript]` or `[json]` blocks that still name Prettier.

## Languages

JavaScript, TypeScript, JSX/TSX, JSON, JSONC, JSON5, CSS, SCSS, Less, HTML, Vue, Svelte, Markdown, MDX, YAML, GraphQL.

## Settings

| Setting                    | Default | What it does                                                                                                                           |
| -------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `bunFmt.path`              | `"bun"` | The bun executable. Read from user settings only, so a workspace cannot change which program runs.                                     |
| `bunFmt.argsWithoutConfig` | `[]`    | Extra flags used only when no formatter config is found above the file, like Prettier's `prettier.useTabs`. Example: `["--use-tabs"]`. |

A `bunfig.toml` counts as config only in the workspace folder or above it, because that is where bun reads it. Bun does not read one in a subfolder, such as a package of a monorepo.

## Good to know

- **Range formatting.** Format on paste and Format Selection use `--range-start` and `--range-end`. `bun fmt` honours them for JavaScript and TypeScript only, so the extension offers range formatting for those languages and no others.
- **Errors.** A syntax error or a missing `bun` is reported in the **bun fmt** output channel and the status bar, never in a pop-up.
- **Restricted Mode.** The extension is off in an untrusted workspace, because `bun fmt` runs the project's JavaScript config files, such as `prettier.config.js`.
- **Project scripts.** A `fmt` script in `package.json` is never run. The extension always passes `--no-script`.
- **Prettier plugins.** `bun fmt` does not load Prettier plugins. If your config lists one that Bun does not include, formatting fails and the error names the plugin.

## Develop

```sh
bun install
bun fmt --check
bun check
bun test
bun run package
code --install-extension build/bun-fmt-0.1.0.vsix --force
```

`bun install` only fetches type definitions. CI runs the same format check, type check and tests on every pull request, then builds the bundle.

`bun run package` builds `dist/extension.js` and packs the `.vsix` by hand, with no `vsce`. It needs a `tar` that can write zip files: the bsdtar that ships with Windows and macOS can, GNU tar cannot. In Git Bash on Windows, GNU tar comes first on the `PATH`, so run the script from PowerShell.

## License

[MIT](LICENSE)
