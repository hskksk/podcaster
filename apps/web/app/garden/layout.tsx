import type { ReactNode } from "react";
import { NotesWorkspace } from "../../components/private/NotesWorkspace";
import { isPrivateSurface } from "../../lib/repo-root";
import { loadPrivateNotes, toNoteCards } from "../../lib/site/private-notes";

export default function GardenLayout({ children }: { children: ReactNode }) {
  if (!isPrivateSurface()) return children;
  return <NotesWorkspace notes={toNoteCards(loadPrivateNotes())}>{children}</NotesWorkspace>;
}
