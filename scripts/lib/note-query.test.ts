import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LABEL_COLORS,
  labelColorIndex,
  listLead,
  listPage,
  listPageButtons,
  listPageCount,
  noteHaystack,
  noteMatchesQuery,
  noteSearchText,
  parseNoteTags,
  queryTerms,
  type NoteCard,
} from "./note-query.ts";

test("flow and block tags keep commas that sit inside quotes", () => {
  assert.deepEqual(parseNoteTags('tags: [マイアイデア・気づき, idea]'), ["マイアイデア・気づき", "idea"]);
  assert.deepEqual(parseNoteTags('tags: ["a, b", \'c\']'), ["a, b", "c"]);
  assert.deepEqual(parseNoteTags("tags:\n  - 一つ\n  - \"二つ\"\nkind: memo"), ["一つ", "二つ"]);
  assert.deepEqual(parseNoteTags("title: なし\n"), []);
  assert.deepEqual(parseNoteTags("tags: []"), []);
});

test("search text drops the duplicate title and keeps the lead", () => {
  const text = noteSearchText("# 題\n\n本文です\n", "題");
  assert.equal(text, "本文です");
  assert.deepEqual(queryTerms(" ＡＩ　メモ "), ["ai", "メモ"]);
});

test("a list row keeps a few dozen characters of the lead", () => {
  const body = `${"あ".repeat(80)}\n\n${"い".repeat(2000)}`;
  const text = noteSearchText(body, "題");
  assert.equal([...text].length, 1500);
  assert.equal(listLead(text), `${"あ".repeat(40)}…`);
  assert.equal(listLead("短い書き出し"), "短い書き出し");
});

test("a list page keeps fifty notes and clamps the page number", () => {
  const items = Array.from({ length: 120 }, (_, index) => index);
  assert.equal(listPageCount(0), 1);
  assert.equal(listPageCount(50), 1);
  assert.equal(listPageCount(51), 2);
  assert.deepEqual(listPage(items, 1), items.slice(0, 50));
  assert.deepEqual(listPage(items, 3), items.slice(100));
  assert.deepEqual(listPage(items, 9), items.slice(100));
  assert.deepEqual(listPageButtons(8, 15), [1, "gap", 7, 8, 9, "gap", 15]);
  assert.deepEqual(listPageButtons(1, 3), [1, 2, 3]);
});

test("a label keeps the same color across calls", () => {
  assert.equal(LABEL_COLORS.length, 24);
  assert.equal(labelColorIndex("実験"), labelColorIndex("実験"));
  assert.equal(labelColorIndex("ＡＩ"), labelColorIndex("AI"));
  assert.ok(labelColorIndex("マイアイデア・気づき") < LABEL_COLORS.length);
  assert.equal(labelColorIndex("実験"), 23);
});

test("incremental search requires every term, across title, tags, and lead", () => {
  const note: NoteCard = {
    slug: "a",
    title: "自分模倣ai",
    date: "2026-06-12",
    category: "AI・機械学習",
    kind: "memo",
    tags: ["マイアイデア・気づき"],
    text: "フィードバックする",
  };
  const hay = noteHaystack(note);
  assert.equal(noteMatchesQuery(hay, queryTerms("模倣 フィードバック")), true);
  assert.equal(noteMatchesQuery(hay, queryTerms("機械学習")), true);
  assert.equal(noteMatchesQuery(hay, queryTerms("マイアイデア")), true);
  assert.equal(noteMatchesQuery(hay, queryTerms("模倣 ない")), false);
  assert.equal(noteMatchesQuery(hay, queryTerms("")), true);
});
