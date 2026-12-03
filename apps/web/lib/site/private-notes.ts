import "server-only";

import { execFileSync } from "node:child_process";
import { getMonorepoRoot, isPrivateSurface } from "../repo-root";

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

export type NoteGroup = { category: string; notes: PrivateNote[] };

type Bundle = { notes: PrivateNote[]; groups: NoteGroup[] };

const empty: Bundle = { notes: [], groups: [] };
let cache: Bundle | undefined;

function bundle(): Bundle {
  if (!isPrivateSurface()) return empty;
  if (cache) return cache;
  const stdout = execFileSync("pnpm", ["exec", "tsx", "scripts/lib/private-notes.ts"], {
    cwd: getMonorepoRoot(),
    encoding: "utf8",
    env: process.env,
    maxBuffer: 64 * 1024 * 1024,
  });
  cache = JSON.parse(stdout) as Bundle;
  return cache;
}

export function loadPrivateNotes(): PrivateNote[] {
  return bundle().notes;
}

function decodeNoteSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export function loadPrivateNote(slug: string): PrivateNote | null {
  const decoded = decodeNoteSlug(slug);
  return loadPrivateNotes().find((note) => note.slug === decoded) ?? null;
}

export function groupPrivateNotes(notes: PrivateNote[]): NoteGroup[] {
  if (notes === bundle().notes) return bundle().groups;
  return bundle().groups;
}
