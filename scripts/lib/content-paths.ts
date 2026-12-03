/**
 * Knowledge corpus paths (private `hskksk/knowledges` layout).
 * Read from CONTENT_ROOT / KEYSTATIC_LOCAL_BASE / `.knowledge-checkout` only —
 * not from podcaster's in-repo `content/`.
 */

import fs from "node:fs";
import path from "node:path";

export const AI_PODCAST_REL = "content/ai-podcast";
export const LEGACY_DOCS_REL = "content/docs";
export const GARDEN_REL = "garden";
/** Previous garden directory. Read when `garden/` is not in the checkout. */
export const LEGACY_NOTES_REL = "notes";
export const LEGACY_CLIPS_REL = "content/web-clips";
export const BLOG_REL = "content/blog";
export const JUKEN_REL = "content/juken";
export const LEGACY_JUKEN_REL = "chugaku-juken";

export type SiteSurface = "public" | "private";

/**
 * Which site this build emits. Unset and any value other than `private` stay public,
 * so the production project cannot switch surfaces by accident.
 */
export function siteSurface(env: NodeJS.ProcessEnv = process.env): SiteSurface {
  return env.SITE_SURFACE === "private" ? "private" : "public";
}

export function isPrivateSurface(env: NodeJS.ProcessEnv = process.env): boolean {
  return siteSurface(env) === "private";
}

/**
 * Public builds leave the garden out. The flag checkouts the tree for a private build.
 * It does not publish `/podcast/web-clips`.
 * `KNOWLEDGE_INCLUDE_NOTES` is the previous name of the same flag.
 */
export function includeKnowledgeGarden(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.KNOWLEDGE_INCLUDE_GARDEN === "1" || env.KNOWLEDGE_INCLUDE_NOTES === "1";
}

/** Sparse paths for `pnpm knowledge:checkout`. Custom `KNOWLEDGE_SPARSE_PATHS` wins. */
export function knowledgeSparsePaths(env: NodeJS.ProcessEnv = process.env): string[] {
  const custom = env.KNOWLEDGE_SPARSE_PATHS?.trim();
  if (custom) return custom.split(",").map((p) => p.trim()).filter(Boolean);
  const paths = ["content", "styles"];
  if (includeKnowledgeGarden(env) || isPrivateSurface(env)) {
    paths.push(GARDEN_REL, LEGACY_NOTES_REL);
  }
  if (isPrivateSurface(env)) paths.push("scripts/note");
  return paths;
}

const SAFE_PATH_RE =
  /^(content\/(?:ai-podcast|docs|web-clips)|garden|notes)\/[^/]+\/index\.mdoc$/;

export function assertSafeKnowledgePath(rel: string): boolean {
  if (rel.includes("..") || rel.includes("\\") || rel.includes("\0")) return false;
  return SAFE_PATH_RE.test(rel);
}

export function getMonorepoRoot(): string {
  if (process.env.PODCASTER_ROOT) {
    return path.resolve(process.env.PODCASTER_ROOT);
  }
  let dir = process.cwd();
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

export function getContentRoot(): string {
  if (process.env.CONTENT_ROOT) {
    return path.resolve(process.env.CONTENT_ROOT);
  }
  if (process.env.KEYSTATIC_LOCAL_BASE) {
    return path.resolve(process.env.KEYSTATIC_LOCAL_BASE);
  }
  return path.join(getMonorepoRoot(), ".knowledge-checkout");
}

export function aiPodcastDir(): string {
  const root = getContentRoot();
  const next = path.join(root, AI_PODCAST_REL);
  if (fs.existsSync(next)) return next;
  return path.join(root, LEGACY_DOCS_REL);
}

/** `garden/` when present, otherwise `notes/`, otherwise the legacy clips tree. */
export function resolveGardenRel(root = getContentRoot()): string {
  if (fs.existsSync(path.join(root, GARDEN_REL))) return GARDEN_REL;
  if (fs.existsSync(path.join(root, LEGACY_NOTES_REL))) return LEGACY_NOTES_REL;
  if (fs.existsSync(path.join(root, LEGACY_CLIPS_REL))) return LEGACY_CLIPS_REL;
  return GARDEN_REL;
}

export function gardenDir(): string {
  return path.join(getContentRoot(), resolveGardenRel());
}

export function jukenDir(): string {
  return path.join(getContentRoot(), JUKEN_REL);
}

export function blogDir(): string {
  return path.join(getContentRoot(), BLOG_REL);
}

/** Map geometry for `/juken/history-map` (ship with podcaster, not knowledges). */
export const HISTORY_MAP_GEO_REL = "apps/web/data/juken/history-map/geo.json";
const HISTORY_MAP_RENDER_REL = "apps/web/data/juken/history-map/render.json";
const HISTORY_MAP_TOPOLOGY_REL = "apps/web/data/juken/history-map/topology.json";

export function historyMapGeoPath(): string {
  return path.join(getMonorepoRoot(), HISTORY_MAP_GEO_REL);
}

export function historyMapRenderPath(): string {
  return path.join(getMonorepoRoot(), HISTORY_MAP_RENDER_REL);
}

export function historyMapTopologyPath(): string {
  return path.join(getMonorepoRoot(), HISTORY_MAP_TOPOLOGY_REL);
}

export function aiPodcastRelPrefix(): string {
  const root = getContentRoot();
  if (fs.existsSync(path.join(root, AI_PODCAST_REL))) return AI_PODCAST_REL;
  return LEGACY_DOCS_REL;
}

export function gardenRelPrefix(): string {
  return resolveGardenRel();
}

/** Repo-relative path for Capture / GitHub commits (knowledge repo). */
export function captureEntryPath(collection: "docs" | "web-clips", slug: string): string {
  if (collection === "docs") {
    return `${AI_PODCAST_REL}/${slug}/index.mdoc`;
  }
  return `${gardenRelPrefix()}/${slug}/index.mdoc`;
}

export function collectionFromCapturePath(rel: string): "docs" | "web-clips" | null {
  if (rel.startsWith(`${AI_PODCAST_REL}/`) || rel.startsWith(`${LEGACY_DOCS_REL}/`)) return "docs";
  if (
    rel.startsWith(`${GARDEN_REL}/`) ||
    rel.startsWith(`${LEGACY_NOTES_REL}/`) ||
    rel.startsWith(`${LEGACY_CLIPS_REL}/`)
  ) {
    return "web-clips";
  }
  return null;
}

export function aiPodcastContentPathCandidates(dir: string): string[] {
  return [`${AI_PODCAST_REL}/${dir}/index.mdoc`, `${LEGACY_DOCS_REL}/${dir}/index.mdoc`];
}

export type QueuedWalkTarget = { absDir: string; relPrefix: string };

/** Directories to scan for `podcast: queued` (ingest-queued). */
export function queuedIngestWalkTargets(): QueuedWalkTarget[] {
  const root = getContentRoot();
  const out: QueuedWalkTarget[] = [];
  const add = (rel: string) => {
    const abs = path.join(root, rel);
    if (fs.existsSync(abs)) out.push({ absDir: abs, relPrefix: rel });
  };
  add(AI_PODCAST_REL);
  add(LEGACY_DOCS_REL);
  add(GARDEN_REL);
  add(LEGACY_NOTES_REL);
  add(LEGACY_CLIPS_REL);
  return out;
}