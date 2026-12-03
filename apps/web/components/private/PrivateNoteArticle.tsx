import { notFound } from "next/navigation";
import { MarkdocArticleBody } from "../MarkdocArticleBody";
import { prepareMarkdoc } from "../../lib/markdoc";
import { loadPrivateNote } from "../../lib/site/private-notes";
import { mdocBodyForRender } from "../../lib/site/strip-duplicate-title";

export function PrivateNoteArticle(props: { slug: string }) {
  const note = loadPrivateNote(props.slug);
  if (!note) notFound();
  const renderSource = mdocBodyForRender(note.source, note.title);
  let body: { ok: true; content: ReturnType<typeof prepareMarkdoc>["content"] } | { ok: false; message: string };
  try {
    body = { ok: true, content: prepareMarkdoc(renderSource).content };
  } catch (error) {
    body = { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
  if (!body.ok) {
    return <p className="text-sm text-muted-fg">本文を表示できません。{body.message}</p>;
  }
  return (
    <div className="markdoc">
      <MarkdocArticleBody content={body.content} />
    </div>
  );
}
