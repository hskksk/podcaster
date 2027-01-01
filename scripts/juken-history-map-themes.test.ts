import assert from "node:assert/strict";
import { test } from "node:test";
import { passesExamTierFilter, examTierMark } from "../apps/web/lib/juken/history-map/exam-tier";
import { mergeHistoryMapUrl, parseHistoryMapSearch } from "../apps/web/lib/juken/history-map/history-map-url";
import { buildEventById, parseThemeTrails, resolveThemeSteps } from "../apps/web/lib/juken/history-map/theme-trails";
import type { HistoryEvent } from "../apps/web/lib/juken/history-map/types";

const sampleEvent = (overrides: Partial<HistoryEvent> = {}): HistoryEvent => ({
  year: 645,
  level: 2,
  axis: "s",
  lng: 135,
  lat: 35,
  place: "大和",
  who: "中大兄皇子",
  title: "大化の改新",
  body: "body",
  ...overrides,
});

test("examTierMark and filter", () => {
  assert.equal(examTierMark(undefined), null);
  assert.equal(examTierMark("standard"), "◆");
  const req = sampleEvent();
  const std = sampleEvent({ examTier: "standard" });
  const adv = sampleEvent({ examTier: "advanced" });
  assert.equal(passesExamTierFilter(req, "required"), true);
  assert.equal(passesExamTierFilter(std, "required"), false);
  assert.equal(passesExamTierFilter(adv, "through-standard"), false);
  assert.equal(passesExamTierFilter(std, "through-standard"), true);
});

test("parseThemeTrails resolves steps by event id", () => {
  const events = [sampleEvent({ id: "taika-kaishin", title: "大化の改新" })];
  const byId = buildEventById(events);
  const { doc, errors } = parseThemeTrails(
    {
      version: 1,
      themes: [
        {
          id: "land-system",
          title: "土地制度",
          summary: "summary",
          steps: [{ eventId: "taika-kaishin", label: "班田", note: "メモ" }],
        },
      ],
    },
    byId,
  );
  assert.equal(errors.length, 0);
  assert.ok(doc);
  const steps = resolveThemeSteps(doc!.themes[0]!, byId);
  assert.equal(steps.length, 1);
  assert.equal(steps[0]!.label, "班田");
});

test("parseThemeTrails returns null without event ids", () => {
  const byId = buildEventById([sampleEvent()]);
  const { doc, errors } = parseThemeTrails({ version: 1, themes: [] }, byId);
  assert.equal(doc, null);
  assert.ok(errors.some((e) => e.includes("no id")));
});

test("history map URL query helpers", () => {
  const p = new URLSearchParams("event=taika-kaishin&year=645&theme=land-system");
  assert.deepEqual(parseHistoryMapSearch(p), {
    eventId: "taika-kaishin",
    year: 645,
    themeId: "land-system",
  });
  assert.equal(mergeHistoryMapUrl(p, { clearTheme: true }), "?event=taika-kaishin&year=645");
});