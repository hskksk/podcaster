import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = fileURLToPath(new URL("./validate.ts", import.meta.url));
const example = readFileSync(
  path.join(root, "packages/markdoc-react/docs/design/business-process/examples/order-process.v1.json"),
  "utf8",
).trimEnd();

test("process warnings register a diagnostic while malformed input fails the CLI", (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "process-validation-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const tsconfig = path.join(directory, "tsconfig.json");
  // Script tests run from an installed workspace before the package is built.
  writeFileSync(tsconfig, JSON.stringify({
    compilerOptions: {
      paths: {
        "@hskksk/markdoc-react/server": [path.join(root, "packages/markdoc-react/src/server.ts")],
      },
    },
  }));
  const file = path.join(directory, "order-process.mdoc");
  const run = (version: string) => {
    writeFileSync(file, [
      `{% process version="${version}" alt="Order process" %}`,
      "```json",
      example,
      "```",
      "{% /process %}",
    ].join("\n"));
    const result = spawnSync(process.execPath, ["--import", "tsx", cli, file], {
      cwd: root,
      env: { ...process.env, CI: "true", TSX_TSCONFIG_PATH: tsconfig },
      encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.ok(!result.stderr.includes(directory));
    return result;
  };

  const partial = run("1");
  assert.equal(partial.status, 0, partial.stderr);
  assert.match(partial.stderr, /visualization validation warning: document 1 line \d+ process boundary/);
  assert.match(partial.stdout, /0 errors, [1-9]\d* warnings/);

  const invalid = run("2");
  assert.equal(invalid.status, 1, invalid.stderr);
  assert.match(invalid.stderr, /visualization validation error: document 1 line \d+ process version/);
  assert.match(invalid.stdout, /1 errors, 0 warnings/);
});
