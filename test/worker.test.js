import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { collect, payload, signedCatalog } from "../scripts/catalog.js";
import { serve } from "../worker.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const pin = publicKey
  .export({ type: "spki", format: "der" })
  .toString("base64");
const pem = privateKey.export({ type: "pkcs8", format: "pem" });
const env = { MARKETPLACE_PUBLIC_KEY: pin };
const url = "https://marketplace.example/v1/catalog.json";
const feed = signedCatalog(payload(collect()), pem, pin);

test("the public feed verifies the fixed GitHub source without forwarding user input", async () => {
  const request = new Request(url + "?private=1", {
    headers: { Cookie: "hidden" },
  });
  const response = await serve(request, env, async (source, options) => {
    assert.equal(
      source,
      "https://raw.githubusercontent.com/sgtkingo/StreamerAI-Marketplace/refs/heads/published/catalog.json",
    );
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, "manual");
    return Response.json(feed);
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), feed);
  const head = await serve(
    new Request(url, { method: "HEAD" }),
    env,
    async () => Response.json(feed),
  );
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
});

test("the Worker fails closed on tampering, expiry and outages", async () => {
  for (const download of [
    async () => Response.json({ ...feed, signature: "invalid" }),
    async () =>
      Response.json(
        signedCatalog(payload(collect(), Date.now() - 15 * 86400000), pem, pin),
      ),
    async () => Response.redirect("https://elsewhere.example/", 302),
    async () => new Response(null, { status: 404 }),
    async () => {
      throw new Error("offline");
    },
  ]) {
    const result = await serve(new Request(url), env, download);
    assert.equal(result.status, 503);
    assert.equal(result.headers.get("cache-control"), "no-store");
  }
});

test("static pages stay on Cloudflare and the catalog is read-only", async () => {
  const assets = { fetch: async () => new Response("static") };
  const home = await serve(new Request(new URL("/", url)), { ASSETS: assets });
  assert.equal(await home.text(), "static");
  assert.equal(
    (await serve(new Request(url, { method: "POST" }), env)).status,
    405,
  );
});
