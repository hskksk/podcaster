import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrivateShell } from "../../components/private/PrivateShell";
import { isPrivateSurface } from "../../lib/repo-root";
import { loadNoteDrafts } from "../../lib/site/note-drafts";
import { noteDraftHref } from "../../lib/site/sanitize-content";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata: Metadata = { title: "note下書き", robots: { index: false, follow: false } };

export default function NoteDraftIndexPage() {
  if (!isPrivateSurface()) notFound();
  const { drafts, failures } = loadNoteDrafts();
  return (
    <PrivateShell>
      <h1 className="mb-8 font-serif text-3xl text-fg">note下書き</h1>
      {drafts.length === 0 && failures.length === 0 ? (
        <p className="text-muted-fg">channels.note の原稿はまだありません。</p>
      ) : (
        <ul className="space-y-4">
          {drafts.map((draft) => (
            <li key={draft.slug}>
              <Link href={noteDraftHref(draft.slug)} className="text-lg text-fg no-underline hover:underline">
                {draft.title}
              </Link>
              {draft.distribution ? <p className="text-sm text-muted-fg">{draft.distribution}</p> : null}
            </li>
          ))}
          {failures.map((failure) => (
            <li key={failure.slug}>
              <Link href={noteDraftHref(failure.slug)} className="text-lg text-fg no-underline hover:underline">
                {failure.slug}
              </Link>
              <p className="text-sm text-muted-fg">{failure.message}</p>
            </li>
          ))}
        </ul>
      )}
    </PrivateShell>
  );
}
