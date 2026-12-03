import Link from "next/link";
import { groupPrivateNotes, loadPrivateNotes, type PrivateNote } from "../../lib/site/private-notes";
import { gardenHref } from "../../lib/site/sanitize-content";
import { PrivateShell } from "./PrivateShell";

function NoteRow(props: { note: PrivateNote }) {
  return (
    <li>
      <Link href={gardenHref(props.note.slug)} className="text-lg text-fg no-underline hover:underline">
        {props.note.title}
      </Link>
      <p className="text-sm text-muted-fg">
        {[props.note.date, props.note.kind].filter(Boolean).join(" · ")}
      </p>
    </li>
  );
}

export function NotesIndex() {
  const groups = groupPrivateNotes(loadPrivateNotes());
  const count = groups.reduce((sum, group) => sum + group.notes.length, 0);
  return (
    <PrivateShell>
      <h1 className="mb-2 font-serif text-3xl text-fg">ガーデン</h1>
      <p className="mb-10 text-sm text-muted-fg">{count} 件</p>
      {groups.length === 0 ? (
        <p className="text-muted-fg">まだありません。</p>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <section key={group.category}>
              <h2 className="mb-4 font-serif text-xl text-fg">
                {group.category}
                <span className="ml-2 text-sm text-muted-fg">{group.notes.length}</span>
              </h2>
              <ul className="space-y-4">
                {group.notes.map((note) => (
                  <NoteRow key={note.slug} note={note} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PrivateShell>
  );
}
