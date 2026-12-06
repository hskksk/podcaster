import type { NotationNote } from "../../../lib/juken/history-map/types";

const NOTATION_MARK_LABEL = "表記メモあり";

/** Small marker for events that carry a notation note. */
export function NotationMark() {
  return (
    <span className="hm-note-mark" role="img" aria-label={NOTATION_MARK_LABEL} title={NOTATION_MARK_LABEL}>
      📝
    </span>
  );
}

export function NotationNotes({ notes }: { notes: NotationNote[] }) {
  if (notes.length === 0) return null;
  return (
    <div className="hm-notes">
      {notes.map((n) => (
        <section key={n.id} className="hm-note" aria-label={`表記メモ: ${n.term}`}>
          <div className="hm-note-h">
            <span className="hm-note-badge">📝 表記メモ</span>
            <b>{n.term}</b>
          </div>
          {n.variants?.length ? (
            <ul className="hm-note-vs" aria-label="出てくる書き方">
              {n.variants.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          ) : null}
          <p>{n.note}</p>
          {n.sources?.length ? (
            <details className="hm-note-src">
              <summary>出典</summary>
              <ul>
                {n.sources.map((s) => (
                  <li key={s.url + s.title}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ))}
    </div>
  );
}
