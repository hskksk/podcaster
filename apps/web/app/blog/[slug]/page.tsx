import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdocArticleBody } from "../../../components/MarkdocArticleBody";
import { SiteShell } from "../../../components/SiteShell";
import { prepareMarkdoc } from "../../../lib/markdoc";
import { loadSitePost, loadSitePosts } from "../../../lib/site/blog";
import { feedUrl, loadSiteConfig } from "../../../lib/site/config";
import { mdocBodyForRender } from "../../../lib/site/strip-duplicate-title";
import { isPrivateSurface } from "../../../lib/repo-root";
import { forbidPrivateSurface } from "../../../lib/site/surface";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

type Params = { slug: string };

export function generateStaticParams() {
  if (isPrivateSurface()) return [];
  return loadSitePosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = loadSitePost(slug);
  return { title: post?.title ?? "Blog" };
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  forbidPrivateSurface();
  const { slug } = await params;
  const post = loadSitePost(slug);
  if (!post) notFound();
  const cfg = loadSiteConfig();
  const { content } = prepareMarkdoc(mdocBodyForRender(post.source, post.title));
  return (
    <SiteShell siteTitle={cfg.siteTitle} feedUrl={feedUrl()} articleCount={loadSitePosts().length} width="article">
      <p className="mb-8 text-sm">
        <Link href="/blog" className="text-muted-fg no-underline hover:text-fg">
          ← Blog
        </Link>
      </p>
      <h1 className="mb-8 font-serif text-3xl text-fg">{post.title}</h1>
      <div className="markdoc">
        <MarkdocArticleBody content={content} />
      </div>
    </SiteShell>
  );
}
