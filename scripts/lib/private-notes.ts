import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { notesDir } from "./content-paths.ts";
import { parseFrontmatter, parseTitleFromContent, textify } from "./mdoc.ts";

export type PrivateNote = {
  slug: string;
  title: string;
  date: string;
  category: string;
  kind: string;
  source: string;
  dir: string;
  url?: string;
};

export const UNCATEGORIZED = "未分類";

/** Order used by the private index. Anything else sorts after these, before 未分類. */
export const CATEGORY_ORDER = [
  "AI・機械学習",
  "開発技術・ツール",
  "データサイエンス・ビジネス",
  "コンテンツ制作",
  "個人・ライフスタイル",
  "数学・理論",
  "知識管理・メタ",
];

const CONTROL = /[\0-\x1F\x7F]/;

/** Directory name is the URL slug. Unicode stays. Path separators do not. */
export function noteDirSlug(dir: string): string | null {
  if (!dir || dir === "." || dir === "..") return null;
  if (dir.includes("/") || dir.includes("\\") || dir.includes("\0")) return null;
  if (CONTROL.test(dir)) return null;
  return dir;
}

function noteDate(attrs: Record<string, string>, slug: string): string {
  const explicit = (attrs.publishedAt || attrs.clippedAt || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(explicit)) return explicit;
  const compact = slug.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!compact) return "";
  return `${compact[1]}-${compact[2]}-${compact[3]}`;
}

function compareNotes(a: PrivateNote, b: PrivateNote): number {
  if (a.date !== b.date) {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return b.date.localeCompare(a.date);
  }
  return b.slug.localeCompare(a.slug, "en");
}

export function loadPrivateNotesFrom(dir: string): PrivateNote[] {
  if (!fs.existsSync(dir)) return [];
  const notes: PrivateNote[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = noteDirSlug(entry.name);
    if (!slug) continue;
    const indexPath = path.join(dir, entry.name, "index.mdoc");
    if (!fs.existsSync(indexPath)) continue;
    const source = fs.readFileSync(indexPath, "utf8");
    const { attrs } = parseFrontmatter(source);
    const rawTitle = attrs.title || parseTitleFromContent(textify(source), slug);
    notes.push({
      slug,
      title: rawTitle.trim() || slug,
      date: noteDate(attrs, slug),
      category: attrs.category?.trim() || UNCATEGORIZED,
      kind: attrs.kind?.trim() || "",
      source,
      dir: path.join(dir, entry.name),
      url: attrs.url?.trim() || undefined,
    });
  }
  return notes.sort(compareNotes);
}

export function loadPrivateNotes(): PrivateNote[] {
  return loadPrivateNotesFrom(notesDir());
}

export function loadPrivateNote(slug: string): PrivateNote | null {
  const decoded = decodeURIComponent(slug);
  return loadPrivateNotes().find((note) => note.slug === decoded) ?? null;
}

function categoryRank(category: string): number {
  if (category === UNCATEGORIZED) return 10_000;
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? 1_000 : index;
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return pathToFileURL(path.resolve(entry)).href === import.meta.url;
}

if (isDirectRun()) {
  const notes = loadPrivateNotes();
  process.stdout.write(JSON.stringify({ notes, groups: groupPrivateNotes(notes) }));
}

export function groupPrivateNotes(notes: PrivateNote[]): { category: string; notes: PrivateNote[] }[] {
  const buckets = new Map<string, PrivateNote[]>();
  for (const note of notes) {
    const list = buckets.get(note.category) ?? [];
    list.push(note);
    buckets.set(note.category, list);
  }
  for (const list of buckets.values()) list.sort(compareNotes);
  return [...buckets.keys()]
    .sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b, "ja"))
    .map((category) => ({ category, notes: buckets.get(category) ?? [] }));
}
