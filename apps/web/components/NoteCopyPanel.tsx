"use client";

import { useState } from "react";

function CopyButton(props: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="rounded-md border border-border px-3 py-1.5 text-sm text-fg"
      onClick={() => {
        void navigator.clipboard.writeText(props.text).then(
          () => {
            setDone(true);
            window.setTimeout(() => setDone(false), 1500);
          },
          () => undefined,
        );
      }}
    >
      {done ? "コピーしました" : props.label}
    </button>
  );
}

export function NoteCopyPanel(props: {
  title: string;
  hashtagText: string;
  markdown: string;
  omissions: { kind: string; label: string }[];
  urlHint: boolean;
}) {
  return (
    <aside className="mb-10 rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap gap-2">
        <CopyButton label="タイトルをコピー" text={props.title} />
        {props.hashtagText ? <CopyButton label="ハッシュタグをコピー" text={props.hashtagText} /> : null}
        <CopyButton label="本文をコピー" text={props.markdown} />
      </div>
      {props.omissions.length > 0 ? (
        <ul className="mt-4 list-disc pl-5 text-sm text-muted-fg">
          {props.omissions.map((item) => (
            <li key={`${item.kind}-${item.label}`}>
              {item.kind}: {item.label}
            </li>
          ))}
        </ul>
      ) : null}
      {props.urlHint ? (
        <p className="mt-4 text-sm text-muted-fg">
          URLは1行ずつ貼ってください。複数のURLを一度に貼ると、埋め込みにならないことがあります。
        </p>
      ) : null}
    </aside>
  );
}
