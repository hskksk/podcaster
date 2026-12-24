import { compileFlow } from "@pgflow/dsl";
import * as flows from "../../flows/index.ts";
import { requireServiceRole } from "../_shared/auth.ts";

const registry = new Map<string, (typeof flows)[keyof typeof flows]>();
for (const flow of Object.values(flows)) {
  registry.set(flow.slug, flow);
}

Deno.serve(async (req) => {
  const denied = await requireServiceRole(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const pathname = url.pathname.replace(/^\/[^/]+/, "");
  const match = pathname.match(/^\/flows\/([a-zA-Z0-9_]+)$/);
  if (!match || req.method !== "GET") {
    return Response.json(
      { error: "Not Found", message: `Route ${req.method} ${url.pathname} not found` },
      { status: 404 },
    );
  }

  const flow = registry.get(match[1]);
  if (!flow) {
    return Response.json(
      { error: "Flow Not Found", message: `Flow '${match[1]}' is not registered` },
      { status: 404 },
    );
  }

  try {
    return Response.json({ flowSlug: flow.slug, sql: compileFlow(flow) });
  } catch (error) {
    console.error("Error compiling flow:", error);
    return Response.json(
      { error: "Compilation Error", message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    );
  }
});
