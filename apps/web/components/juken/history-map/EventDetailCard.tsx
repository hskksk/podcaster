import { primaryFigureForWho, type FigureIndex } from "../../../lib/juken/history-map/figures";
import type { ConfusionIndex } from "../../../lib/juken/history-map/confusions";
import type { NotationIndex } from "../../../lib/juken/history-map/notation";
import type { QuizField } from "../../../lib/juken/history-map/quiz";
import type { HistoryAxis, HistoryEvent, HistoryMapBundle } from "../../../lib/juken/history-map/types";
import { ExamTierMark } from "./ExamTierMark";
import { ConfusionMark, ConfusionNotes } from "./ConfusionNotes";
import { FigurePortrait, FigureRichText } from "./FigureRichText";
import { NotationMark, NotationNotes } from "./NotationNotes";
import { QuizFieldValue } from "./QuizFieldValue";

export function EventDetailCard(props: {
  current: HistoryEvent | null;
  axisColor: (ax: HistoryAxis) => string;
  qText: (e: HistoryEvent, t: string) => string;
  wars: HistoryMapBundle["wars"];
  taxonomy: HistoryMapBundle["taxonomy"];
  quizMode: boolean;
  quizFields: QuizField[];
  quizRevealed: Set<number>;
  eventIndex: (e: HistoryEvent) => number;
  onOpenQuiz: (index: number, mode: "q" | "a") => void;
  figureIndex: FigureIndex;
  notationIndex: NotationIndex;
  confusionIndex: ConfusionIndex;
  onJumpToEvent?: (eventTitle: string) => void;
}) {
  const {
    current,
    axisColor,
    qText,
    wars,
    taxonomy,
    quizMode,
    quizFields,
    quizRevealed,
    eventIndex,
    onOpenQuiz,
    figureIndex,
    notationIndex,
    confusionIndex,
    onJumpToEvent,
  } = props;
  if (!current) {
    return <div className="hm-card">この条件に合う出来事は、まだありません。スライダーを右へ動かそう。</div>;
  }
  const col = axisColor(current.axis);
  const idx = eventIndex(current);
  const quizField = quizFields[idx] ?? "t";
  const revealed = quizRevealed.has(idx);
  const showWhoInitial = !quizMode || revealed || quizField !== "who" ? current.who[0] : "?";
  const portrait = !quizMode || revealed || quizField !== "who" ? primaryFigureForWho(current.who, figureIndex) : null;
  const allNotes = notationIndex.get(current.title) ?? [];
  const allConfusions = confusionIndex.get(current.title) ?? [];
  // A note names the variants of the title, year or person, so it waits until the quiz is answered.
  const notes = !quizMode || revealed ? allNotes : [];
  const confusions = !quizMode || revealed ? allConfusions : [];
  const cardExtra = notes.length || confusions.length;
  return (
    <div className={`hm-card${cardExtra ? " hm-card--notes" : ""}`}>
      <div className="hm-h">
        {portrait ? (
          <FigurePortrait fig={portrait} accent={col} />
        ) : (
          <div className="hm-av" style={{ background: col }}>
            {showWhoInitial}
          </div>
        )}
        <div>
          <b>
            <QuizFieldValue
              event={current}
              eventIndex={idx}
              field="y"
              quizMode={quizMode}
              quizField={quizField}
              quizRevealed={revealed}
              onOpenQuiz={onOpenQuiz}
            />{" "}
            <QuizFieldValue
              event={current}
              eventIndex={idx}
              field="t"
              quizMode={quizMode}
              quizField={quizField}
              quizRevealed={revealed}
              onOpenQuiz={onOpenQuiz}
            />
            <ExamTierMark event={current} />
            {allNotes.length ? <NotationMark /> : null}
            {allConfusions.length ? <ConfusionMark /> : null}
          </b>
          <div className="hm-mut">
            {qText(current, current.place)}　／　
            <QuizFieldValue
              event={current}
              eventIndex={idx}
              field="who"
              quizMode={quizMode}
              quizField={quizField}
              quizRevealed={revealed}
              onOpenQuiz={onOpenQuiz}
              figureIndex={figureIndex}
            />
          </div>
        </div>
      </div>
      <p>
        <FigureRichText text={qText(current, current.body)} index={figureIndex} />
      </p>
      <span className="hm-tag" style={{ background: col }}>
        {taxonomy.axes[current.axis][0]}
      </span>
      {current.axis === "w" && wars[current.title] ? (
        <div className="hm-mut">◆＝戦った主な人物のいた場所(赤と青は敵どうし)／点線の丸＝戦いのあった範囲</div>
      ) : null}
      <ConfusionNotes eventTitle={current.title} pairs={confusions} onJumpToEvent={onJumpToEvent} />
      <NotationNotes notes={notes} />
    </div>
  );
}
