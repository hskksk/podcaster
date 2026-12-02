import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "../../components/SiteShell";
import { loadNotePosts } from "../../lib/site/blog";
import { feedUrl, loadSiteConfig } from "../../lib/site/config";
import { noteHref } from "../../lib/site/sanitize-content";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = { title: "note", robots: { index: false, follow: false } };

export default function NoteIndexPage() {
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
