export type HistoryMapUrlState = {
  eventId?: string;
  year?: number;
  themeId?: string;
};

export function parseHistoryMapSearch(params: URLSearchParams): HistoryMapUrlState {
  const out: HistoryMapUrlState = {};
  const event = params.get("event")?.trim();
  if (event) out.eventId = event;
  const theme = params.get("theme")?.trim();
  if (theme) out.themeId = theme;
  const yearRaw = params.get("year")?.trim();
  if (yearRaw) {
    const y = Number(yearRaw);
    if (Number.isFinite(y)) out.year = Math.trunc(y);
  }
  return out;
}

export function historyMapSearchFromState(state: HistoryMapUrlState): URLSearchParams {
  const p = new URLSearchParams();
  if (state.themeId) p.set("theme", state.themeId);
  if (state.eventId) p.set("event", state.eventId);
  if (state.year != null) p.set("year", String(state.year));
  return p;
}

export function mergeHistoryMapUrl(
  current: URLSearchParams,
  patch: Partial<HistoryMapUrlState> & { clearTheme?: boolean; clearEvent?: boolean },
): string {
  const next = parseHistoryMapSearch(current);
  if (patch.clearTheme) delete next.themeId;
  if (patch.clearEvent) delete next.eventId;
  if (patch.themeId !== undefined) {
    if (patch.themeId) next.themeId = patch.themeId;
    else delete next.themeId;
  }
  if (patch.eventId !== undefined) {
    if (patch.eventId) next.eventId = patch.eventId;
    else delete next.eventId;
  }
  if (patch.year !== undefined) {
    if (patch.year == null) delete next.year;
    else next.year = patch.year;
  }
  const qs = historyMapSearchFromState(next).toString();
  return qs ? `?${qs}` : "";
}