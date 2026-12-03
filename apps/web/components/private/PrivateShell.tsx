import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { ThemeToggle } from "../ThemeToggle";

export function PrivateShell(props: { children: ReactNode; width?: "wide" | "article" }) {
  const mainWidth = props.width === "article" ? "max-w-3xl" : "max-w-6xl";
  return (
    <div className="flex min-h-screen flex-col bg-bg text-fg">
      <header className="border-b border-border/70 bg-surface/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/garden" className="font-serif text-lg font-semibold text-fg no-underline">
            ガーデン
          </Link>
          <nav className="flex items-center gap-1" aria-label="非公開">
            <Link
              href="/garden"
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-fg no-underline hover:bg-muted/80 hover:text-fg"
            >
              一覧
            </Link>
            <Link
              href="/note-draft"
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-fg no-underline hover:bg-muted/80 hover:text-fg"
            >
              note下書き
            </Link>
            <ThemeToggle className="ml-1" />
          </nav>
        </div>
      </header>
      <main className={cn("mx-auto w-full flex-1 px-4 py-10 sm:px-6", mainWidth)}>{props.children}</main>
    </div>
  );
}
