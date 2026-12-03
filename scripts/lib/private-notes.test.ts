import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { groupPrivateNotes, loadPrivateNotesFrom, noteDirSlug } from "./private-notes.ts";

test("note slugs keep unicode and reject path separators", () => {
  assert.equal(noteDirSlug("20260402_🧩_メモ"), "20260402_🧩_メモ");
  assert.equal(noteDirSlug("juken"), "juken");
  assert.equal(noteDirSlug("../secret"), null);
  assert.equal(noteDirSlug("a/b"), null);
});

test("notes group by category and keep the directory name as the slug", () => {
  const root = mkdtempSync(path.join(tmpdir(), "private-notes-"));
  const write = (dir: string, body: string) => {
    mkdirSync(path.join(root, dir), { recursive: true });
    writeFileSync(path.join(root, dir, "index.mdoc"), body);
  };
  write(
    "20260402_🧩_メモ",
    "---\ntitle: メモ\ncategory: \"AI・機械学習\"\nkind: memo\n---\n# メモ\n",
  );
  write(
    "juken",
    "---\ntitle: 受験\nkind: idea\n---\n# 受験\n",
  );
  const notes = loadPrivateNotesFrom(root);
  assert.deepEqual(
    notes.map((note) => note.slug),
    ["20260402_🧩_メモ", "juken"],
  );
  const groups = groupPrivateNotes(notes);
  assert.deepEqual(
    groups.map((group) => group.category),
    ["AI・機械学習", "未分類"],
  );
  assert.equal(groups[1].notes[0].date, "");
  assert.equal(notes[0].date, "2026-04-02");
});
