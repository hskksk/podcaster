import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPrivateSurface } from "../../lib/repo-root";

export const dynamic = "force-static";
export const revalidate = false;

export function generateMetadata(): Metadata {
  return { title: "ガーデン", robots: { index: false, follow: false } };
}

export default function GardenIndexPage() {
  if (!isPrivateSurface()) notFound();
  return null;
}
