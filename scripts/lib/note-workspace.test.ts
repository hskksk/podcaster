import assert from "node:assert/strict";
import { test } from "node:test";
import { listTabId, noteTabId, type NoteCard } from "./note-query.ts";
import {
  ALL_TAB_ID,
  MAX_TABS,
  closeTab,
  initialWorkspace,
  openList,
  openNote,
  parseWorkspaceStorage,
  serializeWorkspace,
  syncRoute,
} from "./note-workspace.ts";

function card(slug: string, tags: string[] = [], category = "未分類"): NoteCard {
  return { slug, title: slug, date: "2026-01-01", category, kind: "memo", tags, text: "" };
}

test("opening a tag, then a note, then closing the note returns to that tag", () => {
  const notes = [card("one", ["idea"]), card("two")];
  let state = initialWorkspace(null, notes);
  state = openList(state, { kind: "tag", value: "idea" });
  state = openNote(state, notes[0]);
  assert.equal(state.activeId, noteTabId("one"));
  state = closeTab(state, noteTabId("one"));
  assert.equal(state.activeId, listTabId({ kind: "tag", value: "idea" }));
  assert.equal(state.tabs.some((tab) => tab.kind === "note"), false);
});

test("a note route wins over the saved list, and a missing note is dropped", () => {
  const notes = [card("one", ["idea"]), card("two", [], "AI・機械学習")];
  let state = initialWorkspace(null, notes);
  state = openList(state, { kind: "category", value: "AI・機械学習" });
  state = openNote(state, notes[0]);
  const raw = serializeWorkspace(state);
  const onNote = parseWorkspaceStorage(raw, notes, "one");
  assert.equal(onNote?.activeId, noteTabId("one"));
  assert.ok(onNote?.tabs.some((tab) => tab.id === listTabId({ kind: "category", value: "AI・機械学習" })));

  const onIndex = parseWorkspaceStorage(raw, notes, null);
  assert.equal(onIndex?.activeId, listTabId({ kind: "category", value: "AI・機械学習" }));
  assert.ok(onIndex?.tabs.some((tab) => tab.kind === "note" && tab.slug === "one"));

  const dropped = parseWorkspaceStorage(raw, [notes[1]], null);
  assert.equal(dropped?.tabs.some((tab) => tab.kind === "note"), false);
  assert.equal(parseWorkspaceStorage("{", notes, null), null);
});

test("back to the index selects the list that opened the note", () => {
  const notes = [card("one")];
  let state = initialWorkspace("one", notes);
  state = openList(state, { kind: "untagged" });
  state = openNote(state, notes[0]);
  state = syncRoute(state, null, notes);
  assert.equal(state.activeId, listTabId({ kind: "untagged" }));
});

test("tabs stay within the cap and すべて remains", () => {
  const notes = Array.from({ length: MAX_TABS + 4 }, (_, index) => card(`n${index}`));
  let state = initialWorkspace(null, notes);
  for (const note of notes) state = openNote(state, note);
  assert.equal(state.tabs.length, MAX_TABS);
  assert.equal(state.tabs[0].id, ALL_TAB_ID);
  assert.equal(state.activeId, noteTabId(notes.at(-1)!.slug));
  assert.equal(
    state.tabs.some((tab) => tab.kind === "note" && tab.slug === notes[0].slug),
    false,
  );
});
