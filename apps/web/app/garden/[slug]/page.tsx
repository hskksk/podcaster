import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrivateNoteArticle } from "../../../components/private/PrivateNoteArticle";
import { isPrivateSurface } from "../../../lib/repo-root";
import { loadPrivateNote, loadPrivateNotes } from "../../../lib/site/private-notes";

export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

type Params = { slug: string };

export function generateStaticParams() {
  if (!isPrivateSurface()) return [];
  const notes = loadPrivateNotes();
  if (notes.length === 0) {
    throw new Error("SITE_SURFACE=private but garden/ produced 0 entries at build.");
  }
  return notes.map((note) => ({ slug: note.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: loadPrivateNote(slug)?.title ?? "ガーデン", robots: { index: false, follow: false } };
}

export default async function GardenEntryPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  if (!isPrivateSurface()) notFound();
  return <PrivateNoteArticle slug={slug} />;
}
