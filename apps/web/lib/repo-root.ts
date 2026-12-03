import "server-only";

export {
  getContentRoot,
  getMonorepoRoot,
  includeKnowledgeGarden,
  isPrivateSurface,
  siteSurface,
  aiPodcastDir,
  gardenDir,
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