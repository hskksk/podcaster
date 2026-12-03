import "server-only";

import { notFound } from "next/navigation";
import { isPrivateSurface } from "../repo-root";

export { isPrivateSurface };

/** The private project does not serve the public site. */
export function forbidPrivateSurface(): void {
  if (isPrivateSurface()) notFound();
}
