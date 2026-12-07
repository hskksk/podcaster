import { confusionPartnerTerm } from "../../../lib/juken/history-map/confusions";
import type { ConfusionPair } from "../../../lib/juken/history-map/types";

const CONFUSION_MARK_LABEL = "まちがえやすい項目あり";

export function ConfusionMark() {
  return (
    <span className="hm-conf-mark" role="img" aria-label={CONFUSION_MARK_LABEL} title={CONFUSION_MARK_LABEL}>
      ⚠️
    </span>
  );
}

export function ConfusionNotes({
  eventTitle,
  pairs,
  onJumpToEvent,
}: {
  eventTitle: string;
  pairs: ConfusionPair[];
  onJumpToEvent?: (eventTitle: string) => void;
}) {
  if (pairs.length === 0) return null;
  return (
    <div className="hm-confusions">
      {pairs.map((pair) => {
        const { other, otherEvent } = confusionPartnerTerm(pair, eventTitle);
        return (
          <section key={pair.id} className="hm-conf" aria-label={`まちがえやすい: ${pair.termA}と${pair.termB}`}>
            <div className="hm-conf-h">
              <span className="hm-conf-badge">⚠️ まちがえやすい</span>
              <b>
                {pair.termA} ↔ {pair.termB}
              </b>
            </div>
            <p className="hm-conf-dist">{pair.distinction}</p>
            <p className="hm-conf-hint">
              <span className="hm-conf-hint-l">覚え方</span> {pair.hint}
            </p>
            {otherEvent && onJumpToEvent ? (
              <button type="button" className="hm-conf-link hm-btn" onClick={() => onJumpToEvent(otherEvent)}>
                「{otherEvent}」の出来事へ →
              </button>
            ) : (
              <p className="hm-mut">関連: {other}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}