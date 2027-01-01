import type { ResolvedThemeStep } from "../../../lib/juken/history-map/theme-trails";
import type { HistoryTheme } from "../../../lib/juken/history-map/types";
import { formatYear } from "../../../lib/juken/history-map/formatYear";
import { ExamTierMark } from "./ExamTierMark";

type Props = {
  themes: HistoryTheme[];
  themeId: string;
  onThemeId: (id: string) => void;
  steps: ResolvedThemeStep[];
  stepIndex: number;
  onStepIndex: (index: number) => void;
  onPickStep: (step: ResolvedThemeStep) => void;
};

export function ThemeTrailPanel({ themes, themeId, onThemeId, steps, stepIndex, onStepIndex, onPickStep }: Props) {
  const current = steps[stepIndex];
  const stepCount = steps.length;

  const go = (delta: number) => {
    const next = Math.max(0, Math.min(stepIndex + delta, stepCount - 1));
    onStepIndex(next);
    const step = steps[next];
    if (step) onPickStep(step);
  };

  return (
    <div className="hm-theme">
      <div className="hm-row hm-theme-themes">
        {themes.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`hm-btn${themeId === t.id ? " on" : ""}`}
            onClick={() => onThemeId(t.id)}
          >
            {t.title}
          </button>
        ))}
      </div>
      {themes.find((t) => t.id === themeId)?.summary ? (
        <p className="hm-theme-summary hm-mut">{themes.find((t) => t.id === themeId)!.summary}</p>
      ) : null}
      {current ? (
        <div className="hm-theme-focus">
          <div className="hm-theme-step-nav">
            <button type="button" className="hm-btn" disabled={stepIndex <= 0} onClick={() => go(-1)}>
              ← まえ
            </button>
            <span className="hm-mut">
              {stepIndex + 1} / {stepCount}
            </span>
            <button type="button" className="hm-btn" disabled={stepIndex >= stepCount - 1} onClick={() => go(1)}>
              つぎ →
            </button>
          </div>
          <div className="hm-theme-card">
            <div className="hm-theme-label">
              <ExamTierMark event={current.event} />
              <b>
                {formatYear(current.event.year)}　{current.label}
              </b>
            </div>
            <p>{current.note}</p>
          </div>
        </div>
      ) : (
        <p className="hm-mut">このテーマに表示できる出来事がありません。上の「階層」や「◆まで」を変えてみてね。</p>
      )}
      <ol className="hm-theme-steps">
        {steps.map((step, i) => (
          <li key={`${step.event.id ?? step.event.title}-${i}`}>
            <button
              type="button"
              className={`hm-it hm-theme-step${i === stepIndex ? " sel" : ""}`}
              onClick={() => {
                onStepIndex(i);
                onPickStep(step);
              }}
            >
              <b>
                <ExamTierMark event={step.event} />
                {formatYear(step.event.year)} {step.label}
              </b>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}