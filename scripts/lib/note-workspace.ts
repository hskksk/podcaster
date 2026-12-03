/**
 * Tab state for the private note workspace.
 * A tab is either a note or a filtered list. Safe to import from the client.
 */

import {
  filterTitle,
  listTabId,
  noteTabId,
  notesForFilter,
  type ListFilter,
  type NoteCard,
} from "./note-query.ts";

export const ALL_TAB_ID = "list:all";
export const MAX_TABS = 16;

const ALL_FILTER: ListFilter = { kind: "all" };

export type WorkspaceTab =
  | { id: string; kind: "list"; title: string; filter: ListFilter }
  | { id: string; kind: "note"; title: string; slug: string };

export type WorkspaceState = {
  tabs: WorkspaceTab[];
  activeId: string;
  lastListId: string;
};

function allTab(): WorkspaceTab {
  return { id: ALL_TAB_ID, kind: "list", title: "すべて", filter: ALL_FILTER };
}

function limitTabs(
  tabs: WorkspaceTab[],
  activeId: string,
  lastListId: string,
): { tabs: WorkspaceTab[]; lastListId: string } {
  const next = [...tabs];
  let listId = lastListId;
  while (next.length > MAX_TABS) {
    const index = next.findIndex((tab) => tab.id !== ALL_TAB_ID && tab.id !== activeId);
    if (index < 0) break;
    if (next[index].id === listId) listId = ALL_TAB_ID;
    next.splice(index, 1);
  }
  return { tabs: next, lastListId: listId };
}

export function initialWorkspace(routeSlug: string | null, notes: readonly NoteCard[]): WorkspaceState {
  const state: WorkspaceState = { tabs: [allTab()], activeId: ALL_TAB_ID, lastListId: ALL_TAB_ID };
  if (!routeSlug) return state;
  const note = notes.find((item) => item.slug === routeSlug);
  if (!note) return state;
  return openNote(state, note);
}

export function openList(state: WorkspaceState, filter: ListFilter): WorkspaceState {
  const id = listTabId(filter);
  const title = filterTitle(filter);
  const existing = state.tabs.find((tab) => tab.id === id);
  if (
    existing?.kind === "list" &&
    existing.title === title &&
    state.activeId === id &&
    state.lastListId === id
  ) {
    return state;
  }
  const tabs = existing
    ? state.tabs.map((tab) => (tab.id === id && tab.kind === "list" ? { ...tab, title } : tab))
    : [...state.tabs, { id, kind: "list" as const, title, filter }];
  const limited = limitTabs(tabs, id, id);
  return { tabs: limited.tabs, activeId: id, lastListId: id };
}

export function openNote(state: WorkspaceState, note: NoteCard): WorkspaceState {
  const id = noteTabId(note.slug);
  const existing = state.tabs.find((tab) => tab.id === id);
  if (existing?.kind === "note" && existing.title === note.title && state.activeId === id) {
    return state;
  }
  const tab: WorkspaceTab = { id, kind: "note", title: note.title, slug: note.slug };
  const tabs = existing ? state.tabs.map((item) => (item.id === id ? tab : item)) : [...state.tabs, tab];
  const limited = limitTabs(tabs, id, state.lastListId);
  return { ...state, tabs: limited.tabs, activeId: id, lastListId: limited.lastListId };
}

export function selectTab(state: WorkspaceState, id: string): WorkspaceState {
  const tab = state.tabs.find((item) => item.id === id);
  if (!tab || (tab.id === state.activeId && (tab.kind === "note" || state.lastListId === id))) {
    return state;
  }
  return {
    ...state,
    activeId: id,
    lastListId: tab.kind === "list" ? id : state.lastListId,
  };
}

export function closeTab(state: WorkspaceState, id: string): WorkspaceState {
  if (id === ALL_TAB_ID) return state;
  const index = state.tabs.findIndex((tab) => tab.id === id);
  if (index < 0) return state;
  const tabs = state.tabs.filter((tab) => tab.id !== id);
  const lastListId = state.lastListId === id ? ALL_TAB_ID : state.lastListId;
  if (state.activeId !== id) return { ...state, tabs, lastListId };
  const neighbor = state.tabs[index - 1] ?? state.tabs[index + 1];
  const activeId = neighbor && neighbor.id !== id ? neighbor.id : ALL_TAB_ID;
  const active = tabs.find((tab) => tab.id === activeId);
  return {
    tabs,
    activeId,
    lastListId: active?.kind === "list" ? activeId : lastListId,
  };
}

export function syncRoute(
  state: WorkspaceState,
  routeSlug: string | null,
  notes: readonly NoteCard[],
): WorkspaceState {
  if (routeSlug) {
    const note = notes.find((item) => item.slug === routeSlug);
    if (!note) return state;
    return openNote(state, note);
  }
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  if (active?.kind !== "note") return state;
  const listId = state.tabs.some((tab) => tab.id === state.lastListId && tab.kind === "list")
    ? state.lastListId
    : ALL_TAB_ID;
  return { ...state, activeId: listId };
}

function isListFilter(value: unknown): value is ListFilter {
  if (!value || typeof value !== "object") return false;
  const kind = (value as { kind?: unknown }).kind;
  if (kind === "all" || kind === "untagged") return true;
  if (kind !== "tag" && kind !== "category") return false;
  const tag = (value as { value?: unknown }).value;
  return typeof tag === "string" && tag.length > 0;
}

function filterHasNotes(filter: ListFilter, notes: readonly NoteCard[]): boolean {
  if (filter.kind === "all") return true;
  return notesForFilter(notes, filter).length > 0;
}

export function serializeWorkspace(state: WorkspaceState): string {
  return JSON.stringify({
    v: 1,
    tabs: state.tabs
      .filter((tab) => !(tab.kind === "list" && tab.filter.kind === "all"))
      .map((tab) =>
        tab.kind === "list" ? { kind: "list", filter: tab.filter } : { kind: "note", slug: tab.slug },
      ),
    activeId: state.activeId,
    lastListId: state.lastListId,
  });
}

/** Restore tabs. Unknown notes and empty filters are dropped. A note URL wins over the saved list. */
export function parseWorkspaceStorage(
  raw: string | null,
  notes: readonly NoteCard[],
  routeSlug: string | null,
): WorkspaceState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const record = data as { v?: unknown; tabs?: unknown; activeId?: unknown; lastListId?: unknown };
  if (record.v !== 1 || !Array.isArray(record.tabs)) return null;
  let state = initialWorkspace(null, notes);
  for (const item of record.tabs) {
    if (!item || typeof item !== "object") continue;
    const kind = (item as { kind?: unknown }).kind;
    if (kind === "list") {
      const filter = (item as { filter?: unknown }).filter;
      if (!isListFilter(filter) || filter.kind === "all" || !filterHasNotes(filter, notes)) continue;
      state = openList(state, filter);
    } else if (kind === "note") {
      const slug = (item as { slug?: unknown }).slug;
      if (typeof slug !== "string") continue;
      const note = notes.find((entry) => entry.slug === slug);
      if (!note) continue;
      state = openNote(state, note);
    }
  }
  if (
    typeof record.lastListId === "string" &&
    state.tabs.some((tab) => tab.id === record.lastListId && tab.kind === "list")
  ) {
    state = { ...state, lastListId: record.lastListId };
  }
  if (routeSlug) return syncRoute(state, routeSlug, notes);
  if (
    typeof record.activeId === "string" &&
    state.tabs.some((tab) => tab.id === record.activeId && tab.kind === "list")
  ) {
    return selectTab(state, record.activeId);
  }
  return selectTab(state, state.lastListId);
}
