import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, verify } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  collect,
  packageAsset,
  payload,
  ROOT,
  signedCatalog,
  readPackage,
} from "../scripts/catalog.js";
import { MAX_PACKAGE_BYTES, verifyCatalog } from "../vendor/sdk.mjs";
import { sample } from "../fixtures/sample.js";

const example = sample.bytes;
const encode = (value) => Buffer.from(JSON.stringify(value));

test("the test clip captions can be installed without granting network access", () => {
  assert.deepEqual(readPackage(example).permissions, { origins: [] });
  assert.match(JSON.parse(example).adapter.tracks[0].content, /Červená/);
});

test("downloads cannot replace optional storage bundles", (t) => {
  const root = mkdtempSync(join(tmpdir(), "streamer-storage-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pkg = JSON.parse(example);
  for (const id of ["ftp", "ftps", "sftp", "nas"]) {
    const path = join(root, id + ".streamer.json");
    pkg.manifest.id = id;
    writeFileSync(path, encode(pkg));
    for (const publisher of ["community", "official"]) {
      assert.throws(() => packageAsset(path, publisher), /reserved ID/);
    }
  }
});

test("unknown code, malformed data and mismatched permissions fail validation", () => {
  for (const edit of [
    (p) => (p.postInstall = "do something"),
    (p) => (p.manifest.publisher = "official"),
    (p) => (p.manifest.sdkVersion = 2),
    (p) => (p.manifest.category = "agent"),
    (p) => (p.manifest.id = "unsafe/name"),
    (p) => (p.manifest.version = "1.2"),
    (p) => p.manifest.permissions.origins.push("https://example.org"),
    (p) => (p.adapter.type = "javascript"),
    (p) => (p.adapter.tracks = []),
    (p) => (p.adapter.tracks[0].season = 1),
    (p) => (p.adapter.tracks[0].year = 3010),
    (p) => (p.adapter.tracks[0].format = "html"),
    (p) => (p.adapter.tracks[0].content = " "),
  ]) {
    const pkg = JSON.parse(example);
    edit(pkg);
    assert.throws(() => readPackage(encode(pkg)), /Invalid/);
  }
  assert.throws(() => readPackage(Buffer.alloc(MAX_PACKAGE_BYTES + 1)), /size/);
});

test("HTTP adapters need one matching HTTPS origin on a public DNS name", () => {
  const pkg = JSON.parse(example);
  const endpoint = "https://api.example.org/streamer";
  pkg.adapter = { type: "http-json", endpoint };
  pkg.manifest.permissions.origins = ["https://api.example.org"];
  assert.deepEqual(readPackage(encode(pkg)), pkg.manifest);
  pkg.manifest.category = "metadata";
  assert.deepEqual(readPackage(encode(pkg)), pkg.manifest);
  pkg.manifest.category = "media";
  assert.throws(() => readPackage(encode(pkg)), /media/);
  pkg.manifest.category = "subtitle";
  pkg.manifest.permissions.origins = ["https://other.example.org"];
  assert.throws(() => readPackage(encode(pkg)), /permission/);
  for (const bad of [
    "http://api.example.org",
    "https://user@api.example.org",
    "https://api.example.org?x",
    "https://localhost",
    "https://internal.local",
    "https://[::1]",
    "https://127.1",
    "https://api.example.org:123",
  ]) {
    pkg.adapter.endpoint = bad;
    pkg.manifest.permissions.origins = [new URL(bad).origin];
    assert.throws(() => readPackage(encode(pkg)));
  }
});

test("the main catalog distributes each media protocol as a separate community release", () => {
  const { assets } = collect();
  for (const [id, name, origin, searchLimit, supported] of [
    ["webshare", "Webshare", "https://webshare.cz", 100, true],
    ["hellspy", "Hellspy", "https://api.hellspy.to", 64, false],
  ]) {
    const asset = assets.find(({ entry }) => entry.manifest.id === id);
    assert.ok(asset);
    const { entry, bytes, filename, tag } = asset;
    const { manifest, adapter } = JSON.parse(bytes);
    assert.equal(entry.publisher, "community");
    assert.equal(manifest.category, "media");
    assert.equal(manifest.name, name);
    assert.deepEqual(manifest.permissions.origins, [origin]);
    assert.deepEqual(entry.manifest, manifest);
    assert.equal(filename, id + "-" + manifest.version + ".streamer.json");
    assert.equal(tag, id + "-v" + manifest.version);
    assert.equal(entry.artifact.bytes, bytes.length);
    assert.equal(
      entry.artifact.sha256,
      createHash("sha256").update(bytes).digest("hex"),
    );
    assert.deepEqual(adapter, {
      type: "media-service",
      protocol: id + "-v1",
      searchLimit,
      downloads: supported,
      siblingSubtitles: supported,
    });
    const path = join(ROOT, "plugins", "community", id + ".streamer.json");
    assert.throws(() => packageAsset(path, "official"), /community publisher/);
    for (const change of [
      { downloads: !supported },
      { siblingSubtitles: !supported },
      { protocol: "other-v1" },
      { searchLimit: 101 },
      { endpoint: origin + "/api" },
      { script: "run.js" },
    ])
      assert.throws(() =>
        readPackage(encode({ manifest, adapter: { ...adapter, ...change } })),
      );
    assert.throws(() =>
      readPackage(
        encode({
          manifest,
          adapter: { type: "http-json", endpoint: origin + "/api" },
        }),
      ),
    );
  }
});

test("reviewed packages retain exact byte hashes and the directory controls the badge", (t) => {
  const root = mkdtempSync(join(tmpdir(), "streamer-market-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const d of ["catalog", "plugins/official", "plugins/community"])
    mkdirSync(join(root, d), { recursive: true });
  const revocations = join(root, "catalog", "revoked.json");
  writeFileSync(revocations, "[]");
  assert.deepEqual(JSON.parse(payload(collect(root))).plugins, []);
  const submit = (publisher, pkg, id = pkg.manifest.id) =>
    writeFileSync(
      join(root, "plugins", publisher, `${id}.streamer.json`),
      encode(pkg),
    );
  const pkg = JSON.parse(example);
  submit("community", pkg);
  const asset = collect(root).assets[0];
  assert.equal(asset.entry.publisher, "community");
  assert.equal(
    asset.entry.artifact.sha256,
    createHash("sha256").update(encode(pkg)).digest("hex"),
  );
  assert.equal(asset.entry.artifact.bytes, encode(pkg).length);
  assert.ok(
    asset.entry.artifact.url.endsWith(`/${asset.tag}/${asset.filename}`),
  );
  writeFileSync(
    revocations,
    JSON.stringify([{ id: pkg.manifest.id, version: pkg.manifest.version }]),
  );
  assert.throws(() => payload(collect(root)), /Revoked/);
  writeFileSync(revocations, "[]");
  submit("official", pkg);
  assert.throws(() => collect(root), /reserved/);
  pkg.manifest.id = "builtin";
  submit("official", pkg);
  assert.throws(() => collect(root), /reserved ID: builtin/);
  pkg.manifest.id = "different";
  submit("official", pkg, "a");
  assert.throws(() => collect(root), /Mismatched/);
});

test("catalog signature covers the raw JSON including revocations and expiration", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  const pin = publicKey
    .export({ type: "spki", format: "der" })
    .toString("base64");
  const catalog = collect();
  const revoked = [{ id: "removed", version: "1.0.0" }];
  assert.throws(
    () => payload({ ...catalog, revoked: [...revoked, ...revoked] }),
    /duplicate/,
  );
  const bytes = payload(
    { ...catalog, revoked },
    Date.parse("2026-01-01T00:00:00Z"),
  );
  const envelope = signedCatalog(bytes, pem, pin);
  const sig = Buffer.from(envelope.signature, "base64");
  assert.deepEqual(Buffer.from(envelope.payload, "base64"), bytes);
  assert.ok(verify(null, bytes, publicKey, sig));
  assert.ok(
    !verify(null, Buffer.concat([bytes, Buffer.from(" ")]), publicKey, sig),
  );
  assert.throws(() => signedCatalog(bytes, pem, "another-key"), /Unexpected/);
  assert.throws(() => signedCatalog(bytes), /Missing/);
  const parsed = JSON.parse(bytes);
  assert.deepEqual(
    verifyCatalog(envelope, pin, Date.parse("2026-01-03T00:00:00Z")),
    parsed,
  );
  assert.equal(parsed.expiresAt, "2026-01-15T00:00:00.000Z");
  assert.equal(parsed.revision, 1767225600);
  assert.deepEqual(parsed.revoked, revoked);
  assert.ok(
    parsed.plugins.every((p) =>
      p.artifact.url.startsWith(
        "https://github.com/sgtkingo/StreamerAI-Marketplace/releases/download/",
      ),
    ),
  );
});
