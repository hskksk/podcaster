import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { collectNoteDrafts } from "./note-drafts.ts";

test("note drafts call buildPaste for channels.note and skip the rest", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "note-drafts-"));
  mkdirSync(path.join(root, "scripts", "note"), { recursive: true });
  writeFileSync(
    path.join(root, "scripts", "note", "paste.ts"),
    [
      "export function buildPaste(input) {",
      "  return { markdown: input.body.trim() + '\\n', omissions: [], urlHint: false };",
      "}",
      "",
    ].join("\n"),
  );
  const write = (slug: string, note: string) => {
    mkdirSync(path.join(root, "content", "blog", slug), { recursive: true });
    writeFileSync(path.join(root, "content", "blog", slug, "index.mdoc"), note);
  };
  write(
    "yes",
    "---\ntitle: 公開前\nchannels:\n  note: true\ndistribution:\n  note: queued\nnote:\n  hashtags: [考え]\n---\n本文\n",
  );
  write(
    "no",
    "---\ntitle: サイトだけ\nchannels:\n  site: true\n  note: false\n---\n出さない\n",
  );
  const result = await collectNoteDrafts(root);
  assert.deepEqual(
    result.drafts.map((draft) => draft.slug),
    ["yes"],
  );
  assert.equal(result.drafts[0].markdown, "本文\n");
  assert.equal(result.drafts[0].hashtagText, "#考え");
  assert.equal(result.drafts[0].distribution, "queued");
  assert.deepEqual(result.failures, []);
});
