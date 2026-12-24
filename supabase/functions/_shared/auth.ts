const LOCAL_SUPABASE_HOST = "kong:8000";
const BEARER_PREFIX = "Bearer ";

function isLocalSupabaseEnv(): boolean {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!supabaseUrl) return false;
  try {
    return new URL(supabaseUrl).host === LOCAL_SUPABASE_HOST;
  } catch {
    return false;
  }
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function unauthorized(): Response {
  return Response.json(
    { error: "Unauthorized" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Reject requests that do not carry the service role (or pgflow) secret.
 * Local Supabase (`SUPABASE_URL=http://kong:8000`) is skipped to match
 * pgflow's EdgeWorker auth behavior and local cron calls.
 */
export async function requireServiceRole(req: Request): Promise<Response | null> {
  if (isLocalSupabaseEnv()) return null;

  const expectedValues = [
    Deno.env.get("PGFLOW_AUTH_SECRET"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  ]
    .map((value) => value?.trim() ?? "")
    .filter(Boolean);

  if (expectedValues.length === 0) {
    return Response.json(
      { error: "Server misconfigured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith(BEARER_PREFIX)) return unauthorized();
  const token = header.slice(BEARER_PREFIX.length).trim();
  if (!token) return unauthorized();

  const tokenDigest = await sha256(token);
  for (const expected of expectedValues) {
    if (constantTimeEqual(tokenDigest, await sha256(expected))) return null;
  }
  return unauthorized();
}
