import "server-only";

import fs from "node:fs";
import path from "node:path";
import { channelEnabled } from "../../../../scripts/lib/blog-channels";
import {
  isNotePreviewRef,
  knowledgeRefFromPreviewBranch,
  readKnowledgesPreviewLock,
  vercelGitCommitRef,
} from "../../../../scripts/lib/knowledge-ref";
import { blogDir, getMonorepoRoot } from "../repo-root";
import { sanitizePublicSlug, sanitizePublicText } from "./sanitize-content";

export type BlogPost = {
  slug: string;
  title: string;
  date: string;
  source: string;
  dir: string;
};

export type NoteOmission = { kind: string; label: string };

export type NotePaste = {
  title: string;
  hashtagText: string;
  markdown: string;
  omissions: NoteOmission[];
  urlHint: boolean;
};

export function notePreviewEnabled(): boolean {
  const lockRef = readKnowledgesPreviewLock(getMonorepoRoot())?.ref?.trim();
  if (lockRef) return isNotePreviewRef(lockRef);
  const fromBranch = knowledgeRefFromPreviewBranch(vercelGitCommitRef() ?? "");
  return isNotePreviewRef(fromBranch ?? undefined);
}

function posts(flag: "site" | "note"): BlogPost[] {
  const root = blogDir();
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const indexPath = path.join(root, entry.name, "index.mdoc");
      if (!fs.existsSync(indexPath)) return [];
      const source = fs.readFileSync(indexPath, "utf8");
      if (!channelEnabled(source, flag)) return [];
      const titleLine = source.match(/^title:\s*(.+)$/m)?.[1]?.trim() ?? entry.name;
      const date = source.match(/^publishedAt:\s*(.+)$/m)?.[1]?.trim().slice(0, 10) ?? "";
      return [
        {
          slug: sanitizePublicSlug(entry.name, entry.name),
          title: sanitizePublicText(titleLine.replace(/^["']|["']$/g, "")),
          date: sanitizePublicText(date),
          source,
          dir: path.join(root, entry.name),
        },
      ];
    })
    .sort((a, b) => b.slug.localeCompare(a.slug, "en"));
}

export function loadSitePosts(): BlogPost[] {
  return posts("site");
}

export function loadNotePosts(): BlogPost[] {
  if (!notePreviewEnabled()) return [];
  return posts("note");
}

export function loadSitePost(slug: string): BlogPost | null {
  return loadSitePosts().find((post) => post.slug === decodeURIComponent(slug)) ?? null;
}

export function loadNotePost(slug: string): BlogPost | null {
  return loadNotePosts().find((post) => post.slug === decodeURIComponent(slug)) ?? null;
}

export function loadNotePaste(dir: string): NotePaste | null {
  const markdownPath = path.join(dir, "note.md");
  const metaPath = path.join(dir, "note.json");
  if (!fs.existsSync(markdownPath) || !fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as Partial<NotePaste>;
  return {
    title: meta.title ?? "",
    hashtagText: meta.hashtagText ?? "",
    markdown: fs.readFileSync(markdownPath, "utf8"),
    omissions: Array.isArray(meta.omissions) ? meta.omissions : [],
    urlHint: meta.urlHint === true,
  };
}
