import type { NotationNote, NotationSource } from "./types";

export type NotationIndex = Map<string, NotationNote[]>;

const NOTE_MAX_CHARS = 120;

function isString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

/**
 * Read `notation.json` as written by hand in knowledges. Entries that cannot be
 * shown are dropped and reported, so one bad entry does not break the page build.
 * Pass `eventTitles` to also report links to events that do not exist.
 */
export function parseNotation(
  raw: unknown,
  eventTitles?: readonly string[],
): { notes: NotationNote[]; errors: string[] } {
  const notes: NotationNote[] = [];
  const errors: string[] = [];
  if (!Array.isArray(raw)) {
    return { notes, errors: ["notation.json must be an array"] };
  }
  const titles = eventTitles ? new Set(eventTitles) : null;
  const seenIds = new Set<string>();

  raw.forEach((item, i) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const label = isString(entry.id) ? entry.id : `#${i}`;
    if (!isString(entry.id) || !isString(entry.term) || !isString(entry.note)) {
      errors.push(`${label}: id, term and note are required`);
      return;
    }
    if (seenIds.has(entry.id)) {
      errors.push(`${label}: duplicate id`);
      return;
    }
    seenIds.add(entry.id);
    if ([...entry.note].length > NOTE_MAX_CHARS) {
      errors.push(`${label}: note is longer than ${NOTE_MAX_CHARS} characters`);
    }

    const events = Array.isArray(entry.events) ? entry.events.filter(isString) : [];
    if (events.length === 0) {
      errors.push(`${label}: events must list at least one event title`);
      return;
    }
    if (titles) {
      for (const title of events) {
        if (!titles.has(title)) errors.push(`${label}: no event titled "${title}"`);
      }
    }

    const variants = Array.isArray(entry.variants) ? entry.variants.filter(isString) : [];
    const sources: NotationSource[] = [];
    if (Array.isArray(entry.sources)) {
      entry.sources.forEach((s) => {
        const src = (s ?? {}) as Record<string, unknown>;
        if (isString(src.title) && isString(src.url) && src.url.startsWith("https://")) {
          sources.push({ title: src.title, url: src.url });
        } else {
          errors.push(`${label}: each source needs a title and an https:// url`);
        }
      });
    }

    notes.push({
      id: entry.id,
      term: entry.term,
      note: entry.note,
      events,
      ...(variants.length ? { variants } : {}),
      ...(sources.length ? { sources } : {}),
    });
  });

  return { notes, errors };
}

/** Notes by the title of the event they are shown on. */
export function buildNotationIndex(notes: NotationNote[]): NotationIndex {
  const index: NotationIndex = new Map();
  for (const note of notes) {
    for (const title of note.events) {
      const list = index.get(title);
      if (list) list.push(note);
      else index.set(title, [note]);
    }
  }
  return index;
}
