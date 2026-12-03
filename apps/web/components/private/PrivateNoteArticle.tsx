import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdocArticleBody } from "../MarkdocArticleBody";
import { prepareMarkdoc } from "../../lib/markdoc";
import { loadPrivateNote } from "../../lib/site/private-notes";
import { mdocBodyForRender } from "../../lib/site/strip-duplicate-title";
import { PrivateShell } from "./PrivateShell";

export function PrivateNoteArticle(props: { slug: string }) {
  const note = loadPrivateNote(props.slug);
  if (!note) notFound();
  const sourceUrl = note.url && /^https?:\/\//.test(note.url) ? note.url : undefined;
  const renderSource = mdocBodyForRender(note.source, note.title);
  let body: { ok: true; content: ReturnType<typeof prepareMarkdoc>["content"] } | { ok: false; message: string };
  try {
    body = { ok: true, content: prepareMarkdoc(renderSource).content };
  } catch (error) {
    body = { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
  return (
    <PrivateShell width="article">
      <p className="mb-8 text-sm">
        <Link href="/" className="text-muted-fg no-underline hover:text-fg">
          ← ガーデン
        </Link>
      </p>
      <h1 className="mb-3 font-serif text-3xl text-fg">{note.title}</h1>
      <p className="mb-8 text-sm text-muted-fg">
        {[note.date, note.category, note.kind].filter(Boolean).join(" · ")}
      </p>
      {sourceUrl ? (
        <p className="mb-8 text-sm">
          <a href={sourceUrl} className="text-muted-fg">
            {sourceUrl}
          </a>
        </p>
      ) : null}
      {body.ok ? (
        <div className="markdoc">
          <MarkdocArticleBody content={body.content} />
        </div>
      ) : (
        <p className="text-sm text-muted-fg">本文を表示できません。{body.message}</p>
      )}
    </PrivateShell>
  );
}
