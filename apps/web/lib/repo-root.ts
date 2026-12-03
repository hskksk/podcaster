import "server-only";

export {
  getContentRoot,
  getMonorepoRoot,
  includeKnowledgeNotes,
  isPrivateSurface,
  siteSurface,
  aiPodcastDir,
  notesDir,
  jukenDir,
  blogDir,
  historyMapGeoPath,
  historyMapRenderPath,
  historyMapTopologyPath,
  LEGACY_CLIPS_REL,
  AI_PODCAST_REL,
  LEGACY_DOCS_REL,
} from "../../../scripts/lib/content-paths";

/** @deprecated Use getContentRoot() for Markdoc trees. */
export { getContentRoot as getRepoRoot } from "../../../scripts/lib/content-paths";