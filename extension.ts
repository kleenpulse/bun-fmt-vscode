import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import * as vscode from "vscode";
import { hasFormatterConfig } from "./config";

const LANGUAGES: Record<string, string> = {
  javascript: "js",
  javascriptreact: "jsx",
  typescript: "ts",
  typescriptreact: "tsx",
  json: "json",
  jsonc: "jsonc",
  json5: "json5",
  css: "css",
  scss: "scss",
  less: "less",
  html: "html",
  vue: "vue",
  svelte: "svelte",
  markdown: "md",
  mdx: "mdx",
  yaml: "yaml",
  graphql: "graphql",
};

// bun fmt honours --range-start and --range-end in these languages only. In
// JSON it formats the whole file instead, and in most others it formats nothing.
const RANGE_LANGUAGES = ["javascript", "javascriptreact", "typescript", "typescriptreact"];

let output: vscode.OutputChannel;

function runBunFmt(
  doc: vscode.TextDocument,
  range: vscode.Range | undefined,
  token: vscode.CancellationToken,
): Promise<string | undefined> {
  const config = vscode.workspace.getConfiguration("bunFmt", doc);
  const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
  const isFile = doc.uri.scheme === "file";
  // The workspace folder, so bun reads its .prettierignore and bunfig.toml.
  const cwd = folder?.uri.fsPath ?? (isFile ? dirname(doc.uri.fsPath) : process.cwd());
  // Untitled files get a name inside the workspace so its config still applies.
  const filePath = isFile ? doc.uri.fsPath : join(cwd, `untitled.${LANGUAGES[doc.languageId]}`);

  const args = ["fmt", "--no-script", "--stdin-filepath", filePath];
  if (range) {
    args.push(
      `--range-start=${doc.offsetAt(range.start)}`,
      `--range-end=${doc.offsetAt(range.end)}`,
    );
  }
  const fallback = config.get<string[]>("argsWithoutConfig", []);
  if (fallback.length > 0 && !hasFormatterConfig(filePath, cwd)) {
    args.push(...fallback);
    // If bun finds a config that config.ts does not know, the config still wins.
    // Not for a range: with prefer-file and a config, bun drops the range flags
    // too and formats the whole file.
    if (!range) args.push("--config-precedence=prefer-file");
  }

  const input = doc.getText();

  return new Promise((resolve) => {
    const child = spawn(config.get<string>("path", "bun"), args, { cwd, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (d: string) => (stdout += d));
    child.stderr.setEncoding("utf8").on("data", (d: string) => (stderr += d));
    const cancel = token.onCancellationRequested(() => child.kill());

    let settled = false;
    const settle = (value: string | undefined) => {
      if (settled) return;
      settled = true;
      cancel.dispose();
      resolve(value);
    };
    // Errors go to the output channel and status bar, never a pop-up on every save.
    const fail = (message: string) => {
      if (settled) return;
      output.appendLine(`[${new Date().toLocaleTimeString()}] ${filePath}\n${message.trim()}\n`);
      const first = message.split("\n").find((l) => /error/i.test(l)) ?? message.split("\n")[0];
      vscode.window.setStatusBarMessage(`$(error) bun fmt: ${first.trim()}`, 6000);
      settle(undefined);
    };
    const notRun = (why: string) => `Could not run "${config.get("path", "bun")}": ${why}`;

    child.on("error", (err) => fail(notRun(err.message)));
    child.on("close", (code) => {
      if (token.isCancellationRequested) return settle(undefined);
      // A negative code is a spawn failure (bun not found), not a format error.
      if (code !== null && code < 0) return fail(notRun(`exit code ${code}`));
      if (code !== 0) return fail(stderr || `bun fmt exited with code ${code}`);
      settle(stdout);
    });
    child.stdin.on("error", () => {}); // EPIPE when bun is missing; reported above.
    child.stdin.end(input);
  });
}

async function format(
  doc: vscode.TextDocument,
  range: vscode.Range | undefined,
  token: vscode.CancellationToken,
): Promise<vscode.TextEdit[]> {
  const result = await runBunFmt(doc, range, token);
  if (result === undefined || result === doc.getText()) return [];
  const all = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length));
  return [vscode.TextEdit.replace(all, result)];
}

export function activate(context: vscode.ExtensionContext) {
  output = vscode.window.createOutputChannel("bun fmt");
  const selector = (languages: string[]) =>
    languages.flatMap((language) => [
      { language, scheme: "file" },
      { language, scheme: "untitled" },
    ]);

  context.subscriptions.push(
    output,
    vscode.languages.registerDocumentFormattingEditProvider(selector(Object.keys(LANGUAGES)), {
      provideDocumentFormattingEdits: (doc, _options, token) => format(doc, undefined, token),
    }),
    // Format on paste asks for a range. bun fmt formats the statements in it
    // and leaves the rest of the file alone.
    vscode.languages.registerDocumentRangeFormattingEditProvider(selector(RANGE_LANGUAGES), {
      provideDocumentRangeFormattingEdits: (doc, range, _options, token) =>
        format(doc, range, token),
    }),
  );
}

export function deactivate() {}
