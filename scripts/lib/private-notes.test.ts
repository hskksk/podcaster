import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { assignNoteSlugs, groupPrivateNotes, loadPrivateNotesFrom, noteDirSlug } from "./private-notes.ts";

test("note slugs keep unicode and replace characters that break a path segment", () => {
  assert.equal(noteDirSlug("20260402_🧩_メモ"), "20260402_🧩_メモ");
  assert.equal(noteDirSlug("juken"), "juken");
  assert.equal(
    noteDirSlug("20260519_markdoc-preview_の_{%_d2_%}_タグ対応"),
    "20260519_markdoc-preview_の_d2_タグ対応",
  );
  assert.equal(noteDirSlug("../secret"), null);
  assert.equal(noteDirSlug("a/b"), null);
  assert.equal(noteDirSlug("%"), null);
});

test("clashing directory names get distinct slugs", () => {
  const assigned = assignNoteSlugs(["{%foo%}", "foo"]);
  assert.equal(assigned.get("foo"), "foo");
  assert.match(assigned.get("{%foo%}") ?? "", /^foo-[0-9a-f]{8}$/);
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
  assert.deepEqual(notes[0].tags, []);
});

test("notes keep tags, createdAt, and a searchable lead", () => {
  const root = mkdtempSync(path.join(tmpdir(), "private-notes-tags-"));
  const write = (dir: string, body: string) => {
    mkdirSync(path.join(root, dir), { recursive: true });
    writeFileSync(path.join(root, dir, "index.mdoc"), body);
  };
  write(
    "idea-coaching",
    [
      "---",
      "title: 自己紹介",
      "kind: idea",
      'tags: [idea, "a, b"]',
      'createdAt: "2026-03-01T00:00:00Z"',
      "---",
      "# 自己紹介",
      "",
      "本文です",
      "[リンク](https://example.com)",
      "",
    ].join("\n"),
  );
  write(
    "block-tags",
    ["---", "title: ブロック", "tags:", "  - 一つ", "  - 二つ", "---", "# ブロック", ""].join("\n"),
  );
  write(
    "flow-ja",
    ["---", "title: 気づき", "tags: [マイアイデア・気づき]", "---", "# 気づき", ""].join("\n"),
  );
  const notes = loadPrivateNotesFrom(root);
  const coaching = notes.find((note) => note.slug === "idea-coaching");
  assert.deepEqual(coaching?.tags, ["idea", "a, b"]);
  assert.equal(coaching?.date, "2026-03-01");
  assert.match(coaching?.text ?? "", /本文です/);
  assert.match(coaching?.text ?? "", /リンク/);
  assert.doesNotMatch(coaching?.text ?? "", /example\.com/);
  assert.deepEqual(notes.find((note) => note.slug === "block-tags")?.tags, ["一つ", "二つ"]);
  assert.deepEqual(notes.find((note) => note.slug === "flow-ja")?.tags, ["マイアイデア・気づき"]);
});
