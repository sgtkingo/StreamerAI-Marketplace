import { createPublicKey } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertPublicUrl, verifyCatalog } from "../vendor/sdk.mjs";
import { packageAsset, payload, ROOT, signedCatalog } from "./catalog.js";

// Each run creates a fresh static directory. Only explicitly named packages
// and the signed envelope are public. The independent signing key stays local.
export function exportCommunity({ base, pem, paths, revoked = [], output }) {
  const url = assertPublicUrl(base);
  if (url.href !== base || !base.endsWith("/"))
    throw new Error("Specify a canonical HTTPS root ending in /.");
  if (!paths.length && !revoked.length)
    throw new Error("No packages or withdrawals supplied.");
  const catalogUrl = new URL("v1/catalog.json", url).href;
  assertPublicUrl(catalogUrl);
  const assets = paths.map((path) => packageAsset(path, "community", url));
  const publicKey = createPublicKey(pem)
    .export({ type: "spki", format: "der" })
    .toString("base64");
  const envelope = signedCatalog(payload({ assets, revoked }), pem, publicKey);
  const { revision, expiresAt } = verifyCatalog(envelope, publicKey);
  const directory = join(output, String(revision));
  mkdirSync(output, { recursive: true });
  mkdirSync(directory);
  mkdirSync(join(directory, "packages"));
  mkdirSync(join(directory, "v1"));
  for (const { filename, bytes } of assets)
    writeFileSync(join(directory, "packages", filename), bytes);
  writeFileSync(join(directory, "v1/catalog.json"), JSON.stringify(envelope));
  return { directory, catalogUrl, publicKey, expiresAt };
}

if (import.meta.main) {
  const [base, keyPath, ...paths] = process.argv.slice(2);
  if (!base || !keyPath)
    throw new Error(
      "Usage: npm run export:community -- https://host/catalog/ ../private.pem file.streamer.json [...]",
    );
  const result = exportCommunity({
    base,
    pem: readFileSync(keyPath),
    paths,
    revoked: JSON.parse(
      readFileSync(join(ROOT, "catalog/revoked.json"), "utf8"),
    ),
    output: join(ROOT, "community-dist"),
  });
  console.log(JSON.stringify(result, null, 2));
}
