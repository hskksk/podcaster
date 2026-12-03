import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdocArticleBody } from "../../../components/MarkdocArticleBody";
import { PrivateNoteArticle } from "../../../components/private/PrivateNoteArticle";
import { NoteCopyPanel } from "../../../components/NoteCopyPanel";
import { SiteShell } from "../../../components/SiteShell";
import { prepareMarkdoc } from "../../../lib/markdoc";
import { loadNotePaste, loadNotePost, loadNotePosts } from "../../../lib/site/blog";
import { loadPrivateNote, loadPrivateNotes } from "../../../lib/site/private-notes";
import { feedUrl, loadSiteConfig } from "../../../lib/site/config";
import { sanitizePublicText } from "../../../lib/site/sanitize-content";
import { mdocBodyForRender } from "../../../lib/site/strip-duplicate-title";
import { isPrivateSurface } from "../../../lib/repo-root";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

type Params = { slug: string };

export function generateStaticParams() {
  if (isPrivateSurface()) {
    const notes = loadPrivateNotes();
    if (notes.length === 0) {
      throw new Error("SITE_SURFACE=private but notes/ produced 0 notes at build.");
    }
    return notes.map((note) => ({ slug: note.slug }));
  }
  return loadNotePosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  if (isPrivateSurface()) {
    return { title: loadPrivateNote(slug)?.title ?? "ノート", robots: { index: false, follow: false } };
  }
  const post = loadNotePost(slug);
  return { title: post?.title ?? "note", robots: { index: false, follow: false } };
}

export default async function NotePostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  if (isPrivateSurface()) return <PrivateNoteArticle slug={slug} />;
  const post = loadNotePost(slug);
  if (!post) notFound();
  const paste = loadNotePaste(post.dir);
  const cfg = loadSiteConfig();
  const { content } = prepareMarkdoc(mdocBodyForRender(post.source, post.title));
  return (
    <SiteShell siteTitle={cfg.siteTitle} feedUrl={feedUrl()} articleCount={loadNotePosts().length} width="article">
      <p className="mb-8 text-sm">
        <Link href="/note" className="text-muted-fg no-underline hover:text-fg">
          ← note
        </Link>
      </p>
      <h1 className="mb-8 font-serif text-3xl text-fg">{sanitizePublicText(paste?.title || post.title)}</h1>
      {paste ? (
        <NoteCopyPanel
          title={sanitizePublicText(paste.title)}
          hashtagText={sanitizePublicText(paste.hashtagText)}
          markdown={paste.markdown}
          omissions={paste.omissions.map((item) => ({
            kind: sanitizePublicText(item.kind),
            label: sanitizePublicText(item.label),
          }))}
          urlHint={paste.urlHint}
        />
      ) : null}
      <div className="markdoc">
        <MarkdocArticleBody content={content} />
      </div>
    </SiteShell>
  );
}
