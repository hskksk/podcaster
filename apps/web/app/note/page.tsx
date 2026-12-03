import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotesIndex } from "../../components/private/NotesIndex";
import { SiteShell } from "../../components/SiteShell";
import { loadNotePosts, notePreviewEnabled } from "../../lib/site/blog";
import { feedUrl, loadSiteConfig } from "../../lib/site/config";
import { isPrivateSurface } from "../../lib/repo-root";
import { noteHref } from "../../lib/site/sanitize-content";

export const dynamic = "force-static";
export const revalidate = false;

export function generateMetadata(): Metadata {
  if (isPrivateSurface()) return { title: "ノート", robots: { index: false, follow: false } };
  return { title: "note", robots: { index: false, follow: false } };
}

export default function NoteIndexPage() {
  if (isPrivateSurface()) return <NotesIndex />;
  if (!notePreviewEnabled()) notFound();
  const cfg = loadSiteConfig();
  const posts = loadNotePosts();
  return (
    <SiteShell siteTitle={cfg.siteTitle} feedUrl={feedUrl()} articleCount={posts.length}>
      <h1 className="mb-8 font-serif text-3xl text-fg">note</h1>
      {posts.length === 0 ? (
        <p className="text-muted-fg">記事はまだありません。</p>
      ) : (
        <ul className="space-y-4">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link href={noteHref(post.slug)} className="text-lg text-fg no-underline hover:underline">
                {post.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SiteShell>
  );
}
