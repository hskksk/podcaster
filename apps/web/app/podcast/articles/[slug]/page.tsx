import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCoverHero, ArticleHeader } from "../../../../components/ArticleHeader";
import { ArticlePager } from "../../../../components/ArticlePager";
import { ArticleMinimapLayout } from "../../../../components/ArticleMinimapLayout";
import { SiteShell } from "../../../../components/SiteShell";
import { adjacentPublicDocs } from "../../../../lib/site/adjacent-docs";
import { audioForPublicDoc, fetchArticleAudioMap } from "../../../../lib/site/audio";
import { feedUrl, loadSiteConfig } from "../../../../lib/site/config";
import { fetchArticleImageMap, imageForPublicDoc } from "../../../../lib/site/episode-images";
import { articleOpenGraph } from "../../../../lib/site/open-graph";
import { EpisodePlayer } from "../../../../components/EpisodePlayer";
import { ReadingProgress } from "../../../../components/ReadingProgress";
import { loadPublicDoc, loadPublicDocs } from "../../../../lib/site/docs";
import { loadTreemapSidecar } from "../../../../lib/site/treemap-labels";
import { loadSectionVisualsSidecar } from "../../../../lib/site/section-visuals";
import { MarkdocArticleBody } from "../../../../components/MarkdocArticleBody";
import { mdocBodyForRender } from "../../../../lib/site/strip-duplicate-title";
import { prepareMarkdoc } from "../../../../lib/markdoc";
import { textify } from "../../../../../../scripts/lib/mdoc";
import { isPrivateSurface } from "../../../../lib/repo-root";
import { forbidPrivateSurface } from "../../../../lib/site/surface";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

type Params = { slug: string };

export async function generateStaticParams() {
  if (isPrivateSurface()) return [];
  const docs = loadPublicDocs();
  if (docs.length === 0) {
    throw new Error(
      `content/ai-podcast produced 0 articles at build (cwd=${process.cwd()}). ` +
        "The public site is statically generated like GitHub Pages; the monorepo content/ tree must be visible to `next build`.",
    );
  }
  return docs.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = loadPublicDoc(slug);
  if (!doc) return { title: "Not found" };
  const cfg = loadSiteConfig();
  const imageMap = await fetchArticleImageMap();
  const episodeImage = imageForPublicDoc(imageMap, doc);
  const desc = textify(doc.source)
    .replace(/^#.*$/m, "")
    .replace(/[#*`[\]]/g, "")
    .trim()
    .slice(0, 120)
    .replace(/\n+/g, " ");
  return articleOpenGraph({
    cfg,
    title: doc.title,
    description: desc || cfg.siteDescription,
    date: doc.date,
    imageUrl: episodeImage,
  });
}

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  forbidPrivateSurface();
  const { slug } = await params;
  const doc = loadPublicDoc(slug);
  if (!doc) notFound();
  const cfg = loadSiteConfig();
  const docs = loadPublicDocs();
  const [audioMap, imageMap] = await Promise.all([
    fetchArticleAudioMap(),
    fetchArticleImageMap(),
  ]);
  const audioUrl = audioForPublicDoc(audioMap, doc);
  const coverImageUrl = imageForPublicDoc(imageMap, doc);
  const renderSource = mdocBodyForRender(doc.source, doc.title);
  const treemapSidecar = loadTreemapSidecar("docs", doc.dir, renderSource);
  const sectionVisuals = loadSectionVisualsSidecar("docs", doc.dir, renderSource);
  const { content } = prepareMarkdoc(renderSource, {
    sectionVisualIds: sectionVisuals ? Object.keys(sectionVisuals.bySectionId) : undefined,
  });
  const { prev, next } = adjacentPublicDocs(slug);
  const rss = feedUrl();

  return (
    <>
      <ReadingProgress />
      <SiteShell
        siteTitle={cfg.siteTitle}
        feedUrl={rss}
        articleCount={docs.length}
        variant="public"
        width="wide"
      >
        {coverImageUrl ? (
          <ArticleCoverHero src={coverImageUrl} title={doc.title} />
        ) : null}
        <div className="mx-auto max-w-3xl">
          <p className="mb-8 text-sm">
            <Link href="/podcast" className="font-medium text-muted-fg no-underline hover:text-fg">
              ← 記事一覧
            </Link>
          </p>
          <ArticleHeader
            title={doc.title}
            date={doc.date}
            source={doc.sourceUrl}
            mdocSource={doc.source}
          />
          {audioUrl ? <EpisodePlayer src={audioUrl} className="mb-10" /> : null}
        </div>

        <ArticleMinimapLayout
          source={renderSource}
          treemapSidecar={treemapSidecar}
          sectionVisuals={sectionVisuals}
          pagefindSite="podcast"
        >
          <div className="markdoc">
            <MarkdocArticleBody content={content} />
          </div>
        </ArticleMinimapLayout>

        <div className="mx-auto max-w-3xl">
          <ArticlePager prev={prev} next={next} />
        </div>
      </SiteShell>
    </>
  );
}
