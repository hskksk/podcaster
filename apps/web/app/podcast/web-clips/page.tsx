import { notFound } from "next/navigation";

export const dynamic = "force-static";
export const revalidate = false;

/** Garden entries are not published on this path. The private project serves them at `/garden`. */
export default function WebClipsPage() {
  notFound();
}
