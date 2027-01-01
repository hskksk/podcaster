import type { HistoryEvent, HistoryTheme, HistoryThemeTrails, ThemeTrailStep } from "./types";

const NOTE_MAX_CHARS = 120;

function isString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export type ResolvedThemeStep = {
  event: HistoryEvent;
  label: string;
  note: string;
  index: number;
};

/**
 * Read `theme-trails.json` from knowledges. Invalid entries are dropped and reported.
 * Requires `eventIds` from events that have stable `id` fields.
 */
export function parseThemeTrails(
  raw: unknown,
  eventById: ReadonlyMap<string, HistoryEvent>,
): { doc: HistoryThemeTrails | null; errors: string[] } {
  const errors: string[] = [];
  if (raw == null) return { doc: null, errors };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { doc: null, errors: ["theme-trails.json must be an object"] };
  }
  const root = raw as Record<string, unknown>;
  if (eventById.size === 0) {
    return { doc: null, errors: ["theme-trails skipped: events have no id fields yet"] };
  }
  if (root.version !== 1) {
    errors.push(`theme-trails version must be 1 (got ${String(root.version)})`);
    return { doc: null, errors };
  }
  if (!Array.isArray(root.themes)) {
    errors.push("theme-trails themes must be an array");
    return { doc: null, errors };
  }

  const themes: HistoryTheme[] = [];
  const seenThemeIds = new Set<string>();

  root.themes.forEach((item, ti) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const label = isString(entry.id) ? entry.id : `theme#${ti}`;
    if (!isString(entry.id) || !isString(entry.title) || !isString(entry.summary)) {
      errors.push(`${label}: id, title and summary are required`);
      return;
    }
    if (seenThemeIds.has(entry.id)) {
      errors.push(`${label}: duplicate theme id`);
      return;
    }
    seenThemeIds.add(entry.id);
    if (!Array.isArray(entry.steps) || entry.steps.length === 0) {
      errors.push(`${label}: steps must be a non-empty array`);
      return;
    }

    const steps: ThemeTrailStep[] = [];
    entry.steps.forEach((stepRaw, si) => {
      const step = (stepRaw ?? {}) as Record<string, unknown>;
      if (!isString(step.eventId)) {
        errors.push(`${label} step#${si}: eventId is required`);
        return;
      }
      const event = eventById.get(step.eventId);
      if (!event) {
        errors.push(`${label} step#${si}: unknown eventId ${step.eventId}`);
        return;
      }
      if (!isString(step.note)) {
        errors.push(`${label} step#${si}: note is required`);
        return;
      }
      if ([...step.note].length > NOTE_MAX_CHARS) {
        errors.push(`${label} step#${si}: note longer than ${NOTE_MAX_CHARS} characters`);
      }
      const labelText = isString(step.label) ? step.label : event.title;
      steps.push({ eventId: step.eventId, label: labelText, note: step.note });
    });

    if (steps.length > 0) {
      themes.push({ id: entry.id, title: entry.title, summary: entry.summary, steps });
    }
  });

  if (themes.length === 0) return { doc: null, errors };
  return { doc: { version: 1, themes }, errors };
}

export function buildEventById(events: HistoryEvent[]): Map<string, HistoryEvent> {
  const map = new Map<string, HistoryEvent>();
  for (const e of events) {
    if (e.id) map.set(e.id, e);
  }
  return map;
}

export function resolveThemeSteps(theme: HistoryTheme, eventById: ReadonlyMap<string, HistoryEvent>): ResolvedThemeStep[] {
  const out: ResolvedThemeStep[] = [];
  theme.steps.forEach((step, index) => {
    const event = eventById.get(step.eventId);
    if (!event) return;
    out.push({
      event,
      label: step.label ?? event.title,
      note: step.note,
      index,
    });
  });
  return out;
}

export function historyMapThemesAvailable(doc: HistoryThemeTrails | null | undefined): boolean {
  return (doc?.themes.length ?? 0) > 0;
}