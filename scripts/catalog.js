import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
} from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MAX_PACKAGE_BYTES,
  parsePackage,
  parseCatalog,
  isRevoked,
} from "../vendor/sdk.mjs";
import bundled from "../catalog/bundled.json" with { type: "json" };

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const REPO = "sgtkingo/StreamerAI-Marketplace";
const reserved = [
  ...bundled.map(({ id }) => id),
  "downloaded",
  "ollama",
  "builtin",
  "wikipedia",
  "constructor",
  "prototype",
  "__proto__",
];

export function readPackage(bytes) {
  if (bytes.length > MAX_PACKAGE_BYTES) throw new Error("Invalid package size");
  const { manifest } = parsePackage(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
  );
  return manifest;
}

export function packageAsset(path, publisher, staticBase) {
  const stat = lstatSync(path);
  if (
    !stat.isFile() ||
    !path.endsWith(".streamer.json") ||
    stat.size > MAX_PACKAGE_BYTES
  )
    throw new Error(`Invalid package file: ${path}`);
  const bytes = readFileSync(path);
  const manifest = readPackage(bytes);
  if (
    manifest.category === "media" &&
    (publisher !== "community" || staticBase !== undefined)
  )
    throw new Error(
      "Media services require the main catalog and community publisher.",
    );
  const { id, version } = manifest;
  if (reserved.includes(id)) throw new Error(`Duplicate or reserved ID: ${id}`);
  const tag = `${id}-v${version}`;
  const filename = `${id}-${version}.streamer.json`;
  const artifact = {
    url: staticBase
      ? new URL("packages/" + filename, staticBase).href
      : `https://github.com/${REPO}/releases/download/${tag}/${filename}`,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
  };
  return { entry: { manifest, publisher, artifact }, bytes, filename, tag };
}

export function collect(root = ROOT) {
  const revoked = JSON.parse(
    readFileSync(join(root, "catalog", "revoked.json"), "utf8"),
  );
  const ids = new Set();
  const assets = [];
  for (const publisher of ["official", "community"]) {
    const dir = join(root, "plugins", publisher);
    if (!lstatSync(dir).isDirectory())
      throw new Error("Missing publisher directory");
    for (const name of readdirSync(dir).sort()) {
      if (name === "README.md") continue;
      const asset = packageAsset(join(dir, name), publisher);
      const { id } = asset.entry.manifest;
      if (name !== `${id}.streamer.json`)
        throw new Error(`Mismatched ID: ${name}`);
      if (ids.has(id)) throw new Error(`Duplicate or reserved ID: ${id}`);
      ids.add(id);
      assets.push(asset);
    }
  }
  return { assets, revoked };
}

export function payload({ assets, revoked }, now = Date.now()) {
  const content = {
    schemaVersion: 1,
    revision: Math.floor(now / 1000),
    expiresAt: new Date(now + 14 * 86400000).toISOString(),
    plugins: assets.map(({ entry }) => entry),
    revoked,
  };
  parseCatalog(content);
  for (const {
    manifest: { id, version },
  } of content.plugins) {
    if (isRevoked(content, id, version))
      throw new Error(`Revoked release: ${id}@${version}`);
  }
  return Buffer.from(JSON.stringify(content));
}

export function signedCatalog(bytes, pem, expectedSpki) {
  if (!pem || !expectedSpki)
    throw new Error("Missing catalog signing key or public pin");
  const key = createPrivateKey(pem);
  const pin = createPublicKey(key)
    .export({ type: "spki", format: "der" })
    .toString("base64");
  if (key.asymmetricKeyType !== "ed25519" || pin !== expectedSpki)
    throw new Error("Unexpected catalog signing key");
  return {
    payload: bytes.toString("base64"),
    signature: sign(null, bytes, key).toString("base64"),
  };
}

if (import.meta.main) {
  const catalog = collect();
  console.log(
    `Validated ${catalog.assets.length} package(s), ${payload(catalog).length} catalog bytes.`,
  );
}
