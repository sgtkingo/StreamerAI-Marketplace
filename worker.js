import { verifyCatalog } from "./vendor/sdk.mjs";

const feed =
  "https://raw.githubusercontent.com/sgtkingo/StreamerAI-Marketplace/refs/heads/published/catalog.json";

// Keep the storefront static. Only the expiring feed needs a weekly refresh.
export async function serve(request, env, download = fetch) {
  const url = new URL(request.url);
  if (url.pathname !== "/v1/catalog.json") return env.ASSETS.fetch(request);
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=300, must-revalidate",
    "X-Content-Type-Options": "nosniff",
  };
  // Never forward the browser's headers, address parameters or credentials.
  const response = await download(feed, {
    redirect: "manual",
    signal: AbortSignal.timeout(4000),
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { 200: 300, "400-599": -1 },
    },
  }).catch(() => null);
  try {
    if (response?.status !== 200) throw new Error("Missing feed");
    const text = await response.text();
    verifyCatalog(JSON.parse(text), env.MARKETPLACE_PUBLIC_KEY);
    return new Response(request.method === "HEAD" ? null : text, { headers });
  } catch {
    // Never serve an older deployment snapshot after a withdrawal.
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export default { fetch: (request, env) => serve(request, env) };
