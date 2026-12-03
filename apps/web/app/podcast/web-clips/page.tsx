import { notFound } from "next/navigation";

export const dynamic = "force-static";
export const revalidate = false;

/** Notes are not published on this path. The private project serves them at `/note`. */
export default function WebClipsPage() {
  notFound();
}
