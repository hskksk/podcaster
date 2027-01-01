import type { ExamTier, HistoryEvent } from "./types";

/** ◆ / ◇ shown next to events; omitted tier = no mark (required baseline). */
export function examTierMark(tier: ExamTier | undefined): string | null {
  if (tier === "standard") return "◆";
  if (tier === "advanced") return "◇";
  return null;
}

export type ExamTierFilter = "all" | "required" | "through-standard";

export const EXAM_TIER_FILTER_LABELS: Record<ExamTierFilter, string> = {
  all: "すべて",
  required: "まずこれ",
  "through-standard": "◆まで",
};

export function passesExamTierFilter(event: HistoryEvent, filter: ExamTierFilter): boolean {
  if (filter === "all") return true;
  if (filter === "required") return event.examTier === undefined;
  return event.examTier !== "advanced";
}

/** Show filter UI when any event declares a tier. */
export function historyMapExamTierAvailable(events: HistoryEvent[]): boolean {
  return events.some((e) => e.examTier != null);
}