/** Pure note index helpers. Safe to import from the private workspace client. */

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

/** How much of the body is copied into the client index for incremental search. */
export const SEARCH_TEXT_LIMIT = 1500;

/** Characters of that lead shown on a list row. */
export const LIST_LEAD_LIMIT = 40;

export type NoteCard = {
  slug: string;
  title: string;
  date: string;
  category: string;
  kind: string;
  tags: string[];
  text: string;
  url?: string;
};

export type ListFilter =
  | { kind: "all" }
  | { kind: "tag"; value: string }
  | { kind: "category"; value: string }
  | { kind: "untagged" };

export function compareNotes<T extends { date: string; slug: string }>(a: T, b: T): number {
  if (a.date !== b.date) {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return b.date.localeCompare(a.date);
  }
  return b.slug.localeCompare(a.slug, "en");
}

function categoryRank(category: string): number {
  if (category === UNCATEGORIZED) return 10_000;
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? 1_000 : index;
}

export function groupNotes<T extends { category: string; date: string; slug: string }>(
  notes: readonly T[],
): { category: string; notes: T[] }[] {
  const buckets = new Map<string, T[]>();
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

function uniqueTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const tag of tags) {
    const value = tag.trim();
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Split a flow sequence body (`a, "b, c"`) on commas that sit outside quotes. */
function splitFlow(inner: string): string[] {
  const out: string[] = [];
  let buf = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      if (quote === "'" && ch === "'" && inner[i + 1] === "'") {
        buf += "'";
        i += 1;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      buf += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ",") {
      const value = buf.trim();
      if (value) out.push(value);
      buf = "";
      continue;
    }
    buf += ch;
  }
  const tail = buf.trim();
  if (tail) out.push(tail);
  return out;
}

/** Read `tags` from a frontmatter body (the text between the `---` lines). */
export function parseNoteTags(frontmatter: string): string[] {
  const lines = frontmatter.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^tags\s*:\s*(.*)$/);
    if (!match) continue;
    const rest = match[1].trim();
    if (rest === "" || rest === "|" || rest === ">" || rest === "|-" || rest === ">-") {
      const items: string[] = [];
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim() === "") continue;
        const item = lines[j].match(/^\s+-\s+(.*)$/);
        if (!item) break;
        items.push(unquoteTag(item[1]));
      }
      return uniqueTags(items);
    }
    if (rest.startsWith("[") && rest.endsWith("]")) {
      return uniqueTags(splitFlow(rest.slice(1, -1)).map(unquoteTag));
    }
    const one = unquoteTag(rest);
    return one ? [one] : [];
  }
  return [];
}

function unquoteTag(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      return typeof parsed === "string" ? parsed.trim() : trimmed.slice(1, -1).trim();
    } catch {
      return trimmed.slice(1, -1).trim();
    }
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'").trim();
  }
  return trimmed;
}

export function noteSearchText(body: string, title: string): string {
  let text = body.replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  if (lines[0]?.startsWith("# ")) {
    const heading = lines[0].slice(2).trim();
    if (heading === title.trim()) {
      lines.shift();
      while (lines[0] === "") lines.shift();
    }
  }
  text = lines.join("\n");
  text = text.replace(/```[\s\S]*?```/g, " ");
  text = text.replace(/!\[[^\]]*]\([^)]*\)/g, " ");
  text = text.replace(/\[([^\]]+)]\([^)]*\)/g, "$1");
  text = text.replace(/^#{1,6}\s+/gm, "");
  text = text.replace(/[*_~`>]/g, "");
  text = text.replace(/\s+/g, " ").trim();
  return [...text].slice(0, SEARCH_TEXT_LIMIT).join("");
}

/** Opening shown beside a title. Search keeps the longer lead. */
export function listLead(text: string): string {
  const chars = [...text];
  if (chars.length <= LIST_LEAD_LIMIT) return text;
  return `${chars.slice(0, LIST_LEAD_LIMIT).join("")}…`;
}

export function queryTerms(query: string): string[] {
  return query.normalize("NFKC").trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function noteHaystack(note: Pick<NoteCard, "title" | "category" | "kind" | "text" | "tags">): string {
  return [note.title, note.category, note.kind, note.text, ...note.tags]
    .join("\n")
    .normalize("NFKC")
    .toLowerCase();
}

export function noteMatchesQuery(haystack: string, terms: readonly string[]): boolean {
  return terms.every((term) => haystack.includes(term));
}

export function notesForFilter(notes: readonly NoteCard[], filter: ListFilter): NoteCard[] {
  switch (filter.kind) {
    case "all":
      return [...notes];
    case "tag":
      return notes.filter((note) => note.tags.includes(filter.value));
    case "category":
      return notes.filter((note) => note.category === filter.value);
    case "untagged":
      return notes.filter((note) => note.tags.length === 0);
  }
}

export function filterTitle(filter: ListFilter): string {
  switch (filter.kind) {
    case "all":
      return "すべて";
    case "tag":
      return filter.value;
    case "category":
      return filter.value;
    case "untagged":
      return "タグなし";
  }
}

export function listTabId(filter: ListFilter): string {
  switch (filter.kind) {
    case "all":
      return "list:all";
    case "tag":
      return `list:tag:${filter.value}`;
    case "category":
      return `list:category:${filter.value}`;
    case "untagged":
      return "list:untagged";
  }
}

export function noteTabId(slug: string): string {
  return `note:${slug}`;
}

export function countTags(notes: readonly NoteCard[]): { tag: string; count: number }[] {
  const map = new Map<string, number>();
  for (const note of notes) {
    for (const tag of note.tags) map.set(tag, (map.get(tag) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "ja"));
}
