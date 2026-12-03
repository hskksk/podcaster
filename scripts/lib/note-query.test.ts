import assert from "node:assert/strict";
import { test } from "node:test";
import {
  listLead,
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
