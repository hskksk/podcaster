/**
 * Build note.com paste text by calling knowledges `scripts/note` `buildPaste`.
 * The private checkout includes that directory. This file does not reimplement it.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import yaml from "js-yaml";
import { getContentRoot } from "./content-paths.ts";

export type NoteDraft = {
  slug: string;
  title: string;
  hashtagText: string;
  markdown: string;
  omissions: { kind: string; label: string }[];
  urlHint: boolean;
  distribution: string;
};

export type NoteDraftFailure = { slug: string; sourcePath: string; message: string };

type PasteModule = {
  buildPaste: (input: {
    body: string;
    title: string;
    articleDir: string;
    sourcePath: string;
  }) => { markdown: string; omissions: { kind: string; label: string }[]; urlHint: boolean };
};

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

function hashtagText(tags: unknown): string {
  if (!Array.isArray(tags)) return "";
  return tags
    .filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "")
    .map((tag) => `#${tag.trim().replace(/^[#＃]+/, "")}`)
    .join(" ");
}

export async function collectNoteDrafts(repoRoot: string): Promise<{
  drafts: NoteDraft[];
  failures: NoteDraftFailure[];
}> {
  const blog = path.join(repoRoot, "content", "blog");
  if (!fs.existsSync(blog)) return { drafts: [], failures: [] };
  const selected: { slug: string; file: string; source: string; record: Record<string, unknown> }[] = [];
  for (const entry of fs.readdirSync(blog, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(blog, entry.name, "index.mdoc");
    if (!fs.existsSync(file)) continue;
    const source = fs.readFileSync(file, "utf8");
    const front = source.match(FRONT);
    if (!front) continue;
    const record = asRecord(yaml.load(front[1])) ?? {};
    const channels = asRecord(record.channels);
    if (channels?.note !== true) continue;
    selected.push({ slug: entry.name, file, source, record });
  }
  if (selected.length === 0) return { drafts: [], failures: [] };

  const pastePath = path.join(repoRoot, "scripts", "note", "paste.ts");
  if (!fs.existsSync(pastePath)) {
    throw new Error(`note paste script is missing at ${pastePath}`);
  }
  const mod = (await import(pathToFileURL(pastePath).href)) as PasteModule;
  const drafts: NoteDraft[] = [];
  const failures: NoteDraftFailure[] = [];
  for (const article of selected) {
    const rel = path.posix.join("content", "blog", article.slug, "index.mdoc");
    try {
      const front = article.source.match(FRONT);
      const body = front ? article.source.slice(front[0].length).replace(/^\r?\n/, "") : article.source;
      const note = asRecord(article.record.note);
      const override = typeof note?.title === "string" ? note.title.trim() : "";
      const title = override || (typeof article.record.title === "string" ? article.record.title : article.slug);
      const distribution = asRecord(article.record.distribution);
      const paste = mod.buildPaste({
        body,
        title,
        articleDir: path.dirname(article.file),
        sourcePath: rel,
      });
      drafts.push({
        slug: article.slug,
        title,
        hashtagText: hashtagText(note?.hashtags),
        markdown: paste.markdown,
        omissions: paste.omissions,
        urlHint: paste.urlHint,
        distribution: typeof distribution?.note === "string" ? distribution.note : "",
      });
    } catch (error) {
      failures.push({
        slug: article.slug,
        sourcePath: rel,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  drafts.sort((a, b) => b.slug.localeCompare(a.slug, "en"));
  return { drafts, failures };
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return pathToFileURL(path.resolve(entry)).href === import.meta.url;
}

if (isDirectRun()) {
  const result = await collectNoteDrafts(getContentRoot());
  process.stdout.write(JSON.stringify(result));
}
