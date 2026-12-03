import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoteCopyPanel } from "../../../components/NoteCopyPanel";
import { PrivateShell } from "../../../components/private/PrivateShell";
import { isPrivateSurface } from "../../../lib/repo-root";
import { loadNoteDrafts } from "../../../lib/site/note-drafts";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

type Params = { slug: string };

export function generateStaticParams() {
  if (!isPrivateSurface()) return [];
  const { drafts, failures } = loadNoteDrafts();
  return [...drafts, ...failures].map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const { drafts } = loadNoteDrafts();
  const draft = drafts.find((item) => item.slug === decodeURIComponent(slug));
  return { title: draft?.title ?? "note下書き", robots: { index: false, follow: false } };
}

export default async function NoteDraftPage({ params }: { params: Promise<Params> }) {
  if (!isPrivateSurface()) notFound();
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const { drafts, failures } = loadNoteDrafts();
  const draft = drafts.find((item) => item.slug === decoded);
  const failure = failures.find((item) => item.slug === decoded);
  if (!draft && !failure) notFound();
  return (
    <PrivateShell width="article">
      <p className="mb-8 text-sm">
        <Link href="/note-draft" className="text-muted-fg no-underline hover:text-fg">
          ← note下書き
        </Link>
      </p>
      <h1 className="mb-3 font-serif text-3xl text-fg">{draft?.title ?? failure?.slug}</h1>
      {draft?.distribution ? <p className="mb-8 text-sm text-muted-fg">{draft.distribution}</p> : null}
      {draft ? (
        <NoteCopyPanel
          title={draft.title}
          hashtagText={draft.hashtagText}
          markdown={draft.markdown}
          omissions={draft.omissions}
          urlHint={draft.urlHint}
        />
      ) : (
        <p className="text-sm text-muted-fg">{failure?.message}</p>
      )}
    </PrivateShell>
  );
}
