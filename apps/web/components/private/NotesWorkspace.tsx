"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyEvent, type ReactNode } from "react";
import {
  countTags,
  filterTitle,
  groupNotes,
  LIST_PAGE_SIZE,
  listLead,
  listPage,
  listPageButtons,
  listPageCount,
  listTabId,
  noteHaystack,
  noteMatchesQuery,
  notesForFilter,
  queryTerms,
  type ListFilter,
  type NoteCard,
} from "../../../../scripts/lib/note-query";
import {
  closeTab,
  initialWorkspace,
  openList,
  openNote,
  parseWorkspaceStorage,
  selectTab,
  serializeWorkspace,
  syncRoute,
  type WorkspaceState,
  type WorkspaceTab,
} from "../../../../scripts/lib/note-workspace";
import { cn } from "../../lib/cn";
import { gardenHref } from "../../lib/site/sanitize-content";
import { ThemeToggle } from "../ThemeToggle";

const STORAGE_KEY = "podcaster-note-workspace";
const DROPDOWN_LIMIT = 30;

function routeSlugFromPath(pathname: string): string | null {
  if (!pathname.startsWith("/garden/")) return null;
  const rest = pathname.slice("/garden/".length);
  if (!rest || rest.includes("/")) return null;
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

function httpUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function listHeading(tab: WorkspaceTab): string {
  if (tab.kind !== "list" || tab.filter.kind === "all") return "ガーデン";
  return tab.title;
}

export function NotesWorkspace(props: { notes: NoteCard[]; children?: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "";
  const routeSlug = routeSlugFromPath(pathname);
  const notesRef = useRef(props.notes);
  notesRef.current = props.notes;
  const routeSlugRef = useRef(routeSlug);
  routeSlugRef.current = routeSlug;
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersRef = useRef<HTMLDetailsElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [state, setState] = useState<WorkspaceState>(() => initialWorkspace(routeSlug, props.notes));
  const [storageReady, setStorageReady] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);

  const hay = useMemo(() => {
    const map = new Map<string, string>();
    for (const note of props.notes) map.set(note.slug, noteHaystack(note));
    return map;
  }, [props.notes]);

  useEffect(() => {
    const saved = parseWorkspaceStorage(
      window.localStorage.getItem(STORAGE_KEY),
      notesRef.current,
      routeSlugFromPath(window.location.pathname),
    );
    if (saved) setState(saved);
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeWorkspace(state));
    } catch {
      // The browser may refuse storage. Tabs still work for this view.
    }
  }, [state, storageReady]);

  const seenPath = useRef<string | null>(null);
  useEffect(() => {
    if (seenPath.current === null) {
      seenPath.current = pathname;
      return;
    }
    if (seenPath.current === pathname) return;
    seenPath.current = pathname;
    setState((current) => syncRoute(current, routeSlugFromPath(pathname), notesRef.current));
  }, [pathname]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setCursor(0);
  }, [query, state.activeId]);

  const active = state.tabs.find((tab) => tab.id === state.activeId) ?? state.tabs[0];
  const terms = queryTerms(query);
  const pool = active?.kind === "list" ? notesForFilter(props.notes, active.filter) : props.notes;
  const hits =
    terms.length === 0
      ? pool
      : pool.filter((note) => noteMatchesQuery(hay.get(note.slug) ?? "", terms));
  const grouped = active?.kind === "list" && active.filter.kind === "all" && terms.length === 0;
  const ordered = grouped ? groupNotes(hits).flatMap((group) => group.notes) : hits;
  const listKey = `${active?.id ?? ""}\0${query}`;
  const [pageState, setPageState] = useState({ key: listKey, page: 1 });
  if (pageState.key !== listKey) setPageState({ key: listKey, page: 1 });
  const page = pageState.key === listKey ? pageState.page : 1;
  const pages = listPageCount(ordered.length);
  const currentPage = Math.min(page, pages);
  const pageNotes = listPage(ordered, currentPage);
  const categoryCount = new Map<string, number>();
  if (grouped) {
    for (const note of hits) categoryCount.set(note.category, (categoryCount.get(note.category) ?? 0) + 1);
  }
  useEffect(() => {
    setCursor(0);
  }, [currentPage]);
  const showDropdown = searchFocused && active?.kind === "note" && terms.length > 0;
  const dropdownHits = hits.slice(0, DROPDOWN_LIMIT);
  const keyboardHits = showDropdown ? dropdownHits : active?.kind === "list" && terms.length > 0 ? pageNotes : [];
  const safeCursor = keyboardHits.length === 0 ? 0 : Math.min(cursor, keyboardHits.length - 1);

  useEffect(() => {
    if (keyboardHits.length === 0) return;
    document.getElementById(`note-hit-${safeCursor}`)?.scrollIntoView({ block: "nearest" });
  }, [safeCursor, keyboardHits.length, query, showDropdown]);

  function navigate(next: WorkspaceState) {
    const tab = next.tabs.find((item) => item.id === next.activeId);
    if (!tab) return;
    if (tab.kind === "note") {
      if (routeSlugRef.current !== tab.slug) router.push(gardenHref(tab.slug), { scroll: false });
      return;
    }
    if (routeSlugRef.current) router.push("/garden", { scroll: false });
  }

  function goToPage(next: number) {
    setPageState({ key: listKey, page: next });
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function showList(filter: ListFilter) {
    const next = openList(state, filter);
    setState(next);
    navigate(next);
    filtersRef.current?.removeAttribute("open");
  }

  function showNote(note: NoteCard) {
    const next = openNote(state, note);
    setState(next);
    navigate(next);
    searchRef.current?.blur();
  }

  function activate(id: string) {
    const next = selectTab(state, id);
    setState(next);
    navigate(next);
  }

  function dismiss(id: string) {
    const next = closeTab(state, id);
    setState(next);
    navigate(next);
  }

  function onSearchKeyDown(event: KeyEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      if (query) setQuery("");
      else event.currentTarget.blur();
      return;
    }
    if (keyboardHits.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((current) => Math.min(current + 1, keyboardHits.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const note = keyboardHits[safeCursor];
      if (note) showNote(note);
    }
  }

  function onTabsKeyDown(event: KeyEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const index = state.tabs.findIndex((tab) => tab.id === active?.id);
    const next = state.tabs[index + (event.key === "ArrowRight" ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    activate(next.id);
    document.getElementById(`note-tab-${state.tabs.indexOf(next)}`)?.focus();
  }

  const routeNote = routeSlug ? props.notes.find((note) => note.slug === routeSlug) : undefined;
  const missingRoute = Boolean(routeSlug && !routeNote);
  const showArticle = !missingRoute && active?.kind === "note" && active.slug === routeSlug && routeNote;
  const tags = countTags(props.notes);
  const untagged = props.notes.filter((note) => note.tags.length === 0).length;
  const categories = groupNotes(props.notes);

  return (
    <div className="flex h-dvh flex-col bg-bg text-fg">
      <header className="shrink-0 border-b border-border/70 bg-surface/85">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/garden" className="font-serif text-lg font-semibold text-fg no-underline">
            ガーデン
          </Link>
          <nav className="flex items-center gap-1" aria-label="非公開">
            <Link
              href="/garden"
              aria-current="page"
              className="rounded-md bg-muted px-2.5 py-1.5 text-sm font-medium text-fg no-underline"
            >
              一覧
            </Link>
            <Link
              href="/note-draft"
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-fg no-underline hover:bg-muted/80 hover:text-fg"
            >
              note下書き
            </Link>
            <ThemeToggle className="ml-1" />
          </nav>
        </div>
        <div className="px-4 pb-3 sm:px-6">
          <div className="relative md:max-w-xl">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg"
            strokeWidth={1.75}
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="ノートを検索"
            aria-label="ノートを検索"
            aria-controls={showDropdown ? "note-search-results" : "note-list"}
            aria-activedescendant={keyboardHits.length > 0 ? `note-hit-${safeCursor}` : undefined}
            autoComplete="off"
            className="w-full rounded-xl border border-border bg-bg py-2 pl-10 pr-10 text-sm text-fg shadow-sm placeholder:text-muted-fg focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400/20 dark:focus:border-stone-500 dark:focus:ring-stone-500/20 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              aria-label="検索をクリア"
              onClick={() => {
                setQuery("");
                searchRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-fg hover:bg-muted hover:text-fg"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          ) : null}
          {showDropdown ? (
            <div
              id="note-search-results"
              role="listbox"
              aria-label="検索結果"
              className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-card)]"
            >
              {dropdownHits.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted-fg">該当するノートはありません。</p>
              ) : (
                dropdownHits.map((note, index) => (
                  <button
                    key={note.slug}
                    id={index === safeCursor ? `note-hit-${index}` : undefined}
                    type="button"
                    role="option"
                    aria-selected={index === safeCursor}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setCursor(index)}
                    onClick={() => showNote(note)}
                    className={cn(
                      "block w-full px-3 py-2 text-left text-sm",
                      index === safeCursor ? "bg-muted" : "hover:bg-muted/70",
                    )}
                  >
                    <span className="block font-medium text-fg">{note.title}</span>
                    <span className="block truncate text-xs text-muted-fg">
                      {[note.date, note.category, ...note.tags].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                ))
              )}
              {hits.length > dropdownHits.length ? (
                <p className="border-t border-border px-3 py-2 text-xs text-muted-fg">
                  ほか {hits.length - dropdownHits.length} 件。一覧のタブで続きを見られます。
                </p>
              ) : null}
            </div>
          ) : null}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-border/70 px-3 py-4 md:block">
          <FilterNav
            notes={props.notes}
            tags={tags}
            untagged={untagged}
            categories={categories}
            active={active}
            onShow={showList}
          />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <details ref={filtersRef} className="shrink-0 border-b border-border/70 md:hidden">
            <summary className="cursor-pointer px-4 py-2 text-sm text-muted-fg">絞り込み</summary>
            <div className="max-h-64 overflow-y-auto px-3 pb-3">
              <FilterNav
                notes={props.notes}
                tags={tags}
                untagged={untagged}
                categories={categories}
                active={active}
                onShow={showList}
              />
            </div>
          </details>
          <div
            role="tablist"
            aria-label="開いているタブ"
            onKeyDown={onTabsKeyDown}
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-border/70 px-2 pt-2"
          >
            {state.tabs.map((tab, index) => {
              const selected = tab.id === active?.id;
              const closable = tab.kind === "note" || (tab.kind === "list" && tab.filter.kind !== "all");
              return (
                <div
                  key={tab.id}
                  className={cn(
                    "flex shrink-0 items-center rounded-t-md",
                    selected ? "border border-b-0 border-border bg-bg" : "text-muted-fg",
                  )}
                >
                  <button
                    id={`note-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => activate(tab.id)}
                    className={cn(
                      "max-w-[12rem] truncate px-3 py-1.5 text-sm",
                      selected ? "font-medium text-fg" : "hover:text-fg",
                    )}
                  >
                    {tab.title}
                  </button>
                  {closable ? (
                    <button
                      type="button"
                      aria-label={`${tab.title}のタブを閉じる`}
                      onClick={() => dismiss(tab.id)}
                      className="mr-1 rounded-md p-1 text-muted-fg hover:bg-muted hover:text-fg"
                    >
                      <X className="size-3.5" strokeWidth={1.75} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
            {missingRoute ? (
              <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">{props.children}</div>
            ) : showArticle && routeNote ? (
              <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
                <h1 className="font-serif text-3xl text-fg">{routeNote.title}</h1>
                <p className="mt-3 text-sm text-muted-fg">
                  {routeNote.date ? <time dateTime={routeNote.date}>{routeNote.date}</time> : null}
                  {routeNote.date ? " · " : null}
                  <button
                    type="button"
                    onClick={() => showList({ kind: "category", value: routeNote.category })}
                    className="hover:text-fg hover:underline"
                  >
                    {routeNote.category}
                  </button>
                  {routeNote.kind ? ` · ${routeNote.kind}` : null}
                </p>
                {routeNote.tags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {routeNote.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => showList({ kind: "tag", value: tag })}
                        className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-fg hover:text-fg"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                ) : null}
                {httpUrl(routeNote.url) ? (
                  <p className="mt-4 break-all text-sm">
                    <a href={httpUrl(routeNote.url)!} target="_blank" rel="noreferrer" className="text-muted-fg">
                      {httpUrl(routeNote.url)}
                    </a>
                  </p>
                ) : null}
                <div className="mt-8">{props.children}</div>
              </article>
            ) : active?.kind === "note" ? (
              <p className="px-4 py-8 text-sm text-muted-fg">開いています…</p>
            ) : (
              <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
                <h1 className="font-serif text-3xl text-fg">{active ? listHeading(active) : "ガーデン"}</h1>
                <p className="mt-2 text-sm text-muted-fg" aria-live="polite">
                  {hits.length} 件
                </p>
                <div id="note-list" className="mt-8">
                  {props.notes.length === 0 ? (
                    <p className="text-muted-fg">ノートはまだありません。</p>
                  ) : hits.length === 0 ? (
                    <p className="text-muted-fg">該当するノートはありません。</p>
                  ) : grouped ? (
                    <div className="space-y-10">
                      {groupNotes(pageNotes).map((group) => (
                        <section key={group.category}>
                          <h2 className="mb-2 font-serif text-xl text-fg">
                            <button
                              type="button"
                              onClick={() => showList({ kind: "category", value: group.category })}
                              className="hover:underline"
                            >
                              {group.category}
                            </button>
                            <span className="ml-2 text-sm text-muted-fg">{categoryCount.get(group.category) ?? group.notes.length}</span>
                          </h2>
                          <ul>
                            {group.notes.map((note) => (
                              <NoteRow key={note.slug} note={note} onOpen={showNote} onTag={showList} />
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  ) : (
                    <ul>
                      {pageNotes.map((note, index) => (
                        <NoteRow
                          key={note.slug}
                          note={note}
                          highlighted={keyboardHits.length > 0 && index === safeCursor}
                          hitId={keyboardHits.length > 0 && index === safeCursor ? `note-hit-${index}` : undefined}
                          onOpen={showNote}
                          onTag={showList}
                        />
                      ))}
                    </ul>
                  )}
                  <ListPager page={currentPage} pages={pages} total={ordered.length} onPage={goToPage} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ListPager(props: { page: number; pages: number; total: number; onPage: (page: number) => void }) {
  if (props.pages <= 1) return null;
  const start = (props.page - 1) * LIST_PAGE_SIZE + 1;
  const end = Math.min(props.total, props.page * LIST_PAGE_SIZE);
  return (
    <nav aria-label="ページ" className="mt-8 flex flex-wrap items-center justify-center gap-1">
      <span className="mr-2 text-sm tabular-nums text-muted-fg">
        {start}–{end} / {props.total}
      </span>
      <PagerButton label="前のページ" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
        前へ
      </PagerButton>
      {listPageButtons(props.page, props.pages).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-sm text-muted-fg" aria-hidden>
            …
          </span>
        ) : (
          <PagerButton
            key={item}
            label={`${item}ページ`}
            current={item === props.page}
            onClick={() => props.onPage(item)}
          >
            {item}
          </PagerButton>
        ),
      )}
      <PagerButton
        label="次のページ"
        disabled={props.page >= props.pages}
        onClick={() => props.onPage(props.page + 1)}
      >
        次へ
      </PagerButton>
    </nav>
  );
}

function PagerButton(props: {
  label: string;
  disabled?: boolean;
  current?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-current={props.current ? "page" : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn(
        "min-w-8 rounded-md px-2 py-1 text-sm",
        props.current ? "bg-muted font-medium text-fg" : "text-muted-fg hover:bg-muted/70 hover:text-fg",
        props.disabled && "pointer-events-none opacity-40",
      )}
    >
      {props.children}
    </button>
  );
}

function FilterNav(props: {
  notes: NoteCard[];
  tags: { tag: string; count: number }[];
  untagged: number;
  categories: { category: string; notes: NoteCard[] }[];
  active: WorkspaceTab | undefined;
  onShow: (filter: ListFilter) => void;
}) {
  function pressed(filter: ListFilter): boolean {
    return props.active?.kind === "list" && listTabId(props.active.filter) === listTabId(filter);
  }
  return (
    <nav aria-label="絞り込み" className="space-y-6">
      <div>
        <FilterButton
          label="すべて"
          count={props.notes.length}
          pressed={pressed({ kind: "all" })}
          onClick={() => props.onShow({ kind: "all" })}
        />
      </div>
      {props.tags.length > 0 || props.untagged > 0 ? (
        <div>
          <p className="mb-1 px-2 text-xs font-medium text-muted-fg">タグ</p>
          <ul className="space-y-0.5">
            {props.tags.map((entry) => (
              <li key={entry.tag}>
                <FilterButton
                  label={entry.tag}
                  count={entry.count}
                  pressed={pressed({ kind: "tag", value: entry.tag })}
                  onClick={() => props.onShow({ kind: "tag", value: entry.tag })}
                />
              </li>
            ))}
            {props.untagged > 0 ? (
              <li>
                <FilterButton
                  label={filterTitle({ kind: "untagged" })}
                  count={props.untagged}
                  pressed={pressed({ kind: "untagged" })}
                  onClick={() => props.onShow({ kind: "untagged" })}
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
      {props.categories.length > 0 ? (
        <div>
          <p className="mb-1 px-2 text-xs font-medium text-muted-fg">分類</p>
          <ul className="space-y-0.5">
            {props.categories.map((group) => (
              <li key={group.category}>
                <FilterButton
                  label={group.category}
                  count={group.notes.length}
                  pressed={pressed({ kind: "category", value: group.category })}
                  onClick={() => props.onShow({ kind: "category", value: group.category })}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </nav>
  );
}

function FilterButton(props: { label: string; count: number; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm",
        props.pressed ? "bg-muted font-medium text-fg" : "text-muted-fg hover:bg-muted/70 hover:text-fg",
      )}
    >
      <span className="truncate">{props.label}</span>
      <span className="shrink-0 text-xs tabular-nums">{props.count}</span>
    </button>
  );
}

function NoteRow(props: {
  note: NoteCard;
  highlighted?: boolean;
  hitId?: string;
  onOpen: (note: NoteCard) => void;
  onTag: (filter: ListFilter) => void;
}) {
  const meta = [props.note.date, props.note.category, props.note.kind].filter(Boolean).join(" · ");
  return (
    <li id={props.hitId} className={cn("border-b border-border/70", props.highlighted && "bg-muted")}>
      <button type="button" onClick={() => props.onOpen(props.note)} className="block w-full py-3 text-left">
        <span className="font-medium text-fg">{props.note.title}</span>
        {meta ? <span className="mt-1 block text-sm text-muted-fg">{meta}</span> : null}
        {props.note.text ? (
          <span className="mt-1 block text-sm text-muted-fg">{listLead(props.note.text)}</span>
        ) : null}
      </button>
      {props.note.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1 pb-3">
          {props.note.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => props.onTag({ kind: "tag", value: tag })}
              className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-fg hover:text-fg"
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
