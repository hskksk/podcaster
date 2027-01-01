import { examTierMark } from "../../../lib/juken/history-map/exam-tier";
import type { HistoryEvent } from "../../../lib/juken/history-map/types";

export function ExamTierMark({ event }: { event: HistoryEvent }) {
  const mark = examTierMark(event.examTier);
  if (!mark) return null;
  return (
    <span className="hm-exam-tier" title={event.examTier === "advanced" ? "記述向け" : "標準〜上位"} aria-hidden>
      {mark}
    </span>
  );
}