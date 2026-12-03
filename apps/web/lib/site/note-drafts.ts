import "server-only";

import { execFileSync } from "node:child_process";
import { getMonorepoRoot, isPrivateSurface } from "../repo-root";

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

type NoteDraftResult = { drafts: NoteDraft[]; failures: NoteDraftFailure[] };

const empty: NoteDraftResult = { drafts: [], failures: [] };
let cache: NoteDraftResult | undefined;

/** One process-wide call into knowledges `buildPaste`. Public builds do not run it. */
export function loadNoteDrafts(): NoteDraftResult {
  if (!isPrivateSurface()) return empty;
  if (cache) return cache;
  const stdout = execFileSync("pnpm", ["exec", "tsx", "scripts/lib/note-drafts.ts"], {
    cwd: getMonorepoRoot(),
    encoding: "utf8",
    env: process.env,
    maxBuffer: 32 * 1024 * 1024,
  });
  cache = JSON.parse(stdout) as NoteDraftResult;
  return cache;
}
