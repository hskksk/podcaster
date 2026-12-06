import type { ConfusionPair } from "./types";
import type { QuizField } from "./quiz";

export type ConfusionIndex = Map<string, ConfusionPair[]>;

const DISTINCTION_MAX_CHARS = 120;
const HINT_MAX_CHARS = 80;

function isString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

/**
 * Read `confusions.json` from knowledges. Invalid entries are dropped and reported.
 */
export function parseConfusions(
  raw: unknown,
  eventTitles?: readonly string[],
): { pairs: ConfusionPair[]; errors: string[] } {
  const pairs: ConfusionPair[] = [];
  const errors: string[] = [];
  if (!Array.isArray(raw)) {
    return { pairs, errors: ["confusions.json must be an array"] };
  }
  const titles = eventTitles ? new Set(eventTitles) : null;
  const seenIds = new Set<string>();

  raw.forEach((item, i) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const label = isString(entry.id) ? entry.id : `#${i}`;
    if (!isString(entry.id) || !isString(entry.termA) || !isString(entry.termB) || !isString(entry.distinction) || !isString(entry.hint)) {
      errors.push(`${label}: id, termA, termB, distinction and hint are required`);
      return;
    }
    if (seenIds.has(entry.id)) {
      errors.push(`${label}: duplicate id`);
      return;
    }
    seenIds.add(entry.id);
    if ([...entry.distinction].length > DISTINCTION_MAX_CHARS) {
      errors.push(`${label}: distinction is longer than ${DISTINCTION_MAX_CHARS} characters`);
    }
    if ([...entry.hint].length > HINT_MAX_CHARS) {
      errors.push(`${label}: hint is longer than ${HINT_MAX_CHARS} characters`);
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
      for (const key of ["eventA", "eventB"] as const) {
        const ev = entry[key];
        if (isString(ev) && !titles.has(ev)) errors.push(`${label}: no event titled "${ev}" for ${key}`);
      }
    }

    const eventA = isString(entry.eventA) ? entry.eventA : undefined;
    const eventB = isString(entry.eventB) ? entry.eventB : undefined;

    pairs.push({
      id: entry.id,
      termA: entry.termA,
      termB: entry.termB,
      distinction: entry.distinction,
      hint: entry.hint,
      events,
      ...(eventA ? { eventA } : {}),
      ...(eventB ? { eventB } : {}),
    });
  });

  return { pairs, errors };
}

export function buildConfusionIndex(pairs: ConfusionPair[]): ConfusionIndex {
  const index: ConfusionIndex = new Map();
  for (const pair of pairs) {
    for (const title of pair.events) {
      const list = index.get(title);
      if (list) list.push(pair);
      else index.set(title, [pair]);
    }
  }
  return index;
}

/** The contrasting label (and optional jump target) for an event on this card. */
export function confusionPartnerTerm(pair: ConfusionPair, eventTitle: string): { other: string; otherEvent?: string } {
  if (pair.eventA === eventTitle) {
    return { other: pair.termB, otherEvent: pair.eventB };
  }
  if (pair.eventB === eventTitle) {
    return { other: pair.termA, otherEvent: pair.eventA };
  }
  if (pair.events.includes(eventTitle)) {
    if (pair.eventA && pair.eventA !== eventTitle) {
      return { other: pair.termA, otherEvent: pair.eventA };
    }
    if (pair.eventB && pair.eventB !== eventTitle) {
      return { other: pair.termB, otherEvent: pair.eventB };
    }
    return { other: pair.termB };
  }
  return { other: pair.termB, otherEvent: pair.eventB };
}

/** Prefer confusion partners as quiz wrong choices for title/person fields. */
export function confusionQuizOptions(eventTitle: string, field: QuizField, index: ConfusionIndex, answer: string): string[] {
  if (field === "y") return [];
  const pairs = index.get(eventTitle) ?? [];
  const out: string[] = [];
  const seen = new Set<string>([answer]);
  for (const pair of pairs) {
    const { other } = confusionPartnerTerm(pair, eventTitle);
    const candidates =
      field === "t"
        ? [other, pair.eventA, pair.eventB, pair.termA, pair.termB].filter(isString)
        : [other, pair.termA, pair.termB];
    for (const c of candidates) {
      if (!c || seen.has(c)) continue;
      seen.add(c);
      out.push(c);
    }
  }
  return out;
}