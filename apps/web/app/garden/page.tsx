import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NotesIndex } from "../../components/private/NotesIndex";
import { isPrivateSurface } from "../../lib/repo-root";

export const dynamic = "force-static";
export const revalidate = false;

export function generateMetadata(): Metadata {
  return { title: "ガーデン", robots: { index: false, follow: false } };
}

export default function GardenIndexPage() {
  if (!isPrivateSurface()) notFound();
  return <NotesIndex />;
}
