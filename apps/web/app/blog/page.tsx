import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "../../components/SiteShell";
import { loadSitePosts } from "../../lib/site/blog";
import { feedUrl, loadSiteConfig } from "../../lib/site/config";
import { blogHref } from "../../lib/site/sanitize-content";
import { forbidPrivateSurface } from "../../lib/site/surface";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = { title: "Blog" };

export default function BlogIndexPage() {
  forbidPrivateSurface();
  const cfg = loadSiteConfig();
  const posts = loadSitePosts();
  return (
    <SiteShell siteTitle={cfg.siteTitle} feedUrl={feedUrl()} articleCount={posts.length} variant="public">
      <h1 className="mb-8 font-serif text-3xl text-fg">Blog</h1>
      {posts.length === 0 ? (
        <p className="text-muted-fg">記事はまだありません。</p>
      ) : (
        <ul className="space-y-4">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link href={blogHref(post.slug)} className="text-lg text-fg no-underline hover:underline">
                {post.title}
              </Link>
              {post.date ? <p className="text-sm text-muted-fg">{post.date}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </SiteShell>
  );
}
