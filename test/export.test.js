import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { sample } from "../fixtures/sample.js";
import { verifyCatalog } from "../vendor/sdk.mjs";
import { ROOT } from "../scripts/catalog.js";
import { exportCommunity } from "../scripts/export-community.js";

function options(t) {
  const root = mkdtempSync(join(tmpdir(), "streamer-community-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const path = join(root, sample.filename);
  writeFileSync(path, sample.bytes);
  return {
    base: "https://owner.github.io/cinema/",
    pem: generateKeyPairSync("ed25519").privateKey.export({
      type: "pkcs8",
      format: "pem",
    }),
    paths: [path],
    output: join(root, "output"),
  };
}

test("community exports work under a path, include only public files and verify with the printed pin", (t) => {
  const config = options(t);
  const { directory, catalogUrl, publicKey } = exportCommunity(config);
  assert.equal(catalogUrl, config.base + "v1/catalog.json");
  const files = readdirSync(directory, { recursive: true }).sort();
  assert.deepEqual(files, [
    "packages",
    join("packages", sample.filename),
    "v1",
    join("v1", "catalog.json"),
  ]);
  const envelope = JSON.parse(readFileSync(join(directory, "v1/catalog.json")));
  const { plugins } = verifyCatalog(envelope, publicKey);
  assert.equal(plugins.length, 1);
  const [{ publisher, artifact }] = plugins;
  assert.equal(publisher, "community");
  assert.equal(artifact.url, config.base + "packages/" + sample.filename);
  const bytes = readFileSync(join(directory, "packages", sample.filename));
  assert.deepEqual(bytes, sample.bytes);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    artifact.sha256,
  );
});

test("custom catalogs cannot distribute host media services", (t) => {
  const config = options(t);
  for (const id of ["webshare", "hellspy"]) {
    const path = join(ROOT, "plugins", "community", id + ".streamer.json");
    assert.throws(
      () => exportCommunity({ ...config, paths: [...config.paths, path] }),
      /main catalog/,
    );
    assert.equal(existsSync(config.output), false);
  }
});

test("exports reject malformed and private URLs, duplicate packages and withdrawn versions", (t) => {
  const config = options(t);
  for (const base of [
    "https://user@catalog.example.org/",
    "http://localhost:3000/",
    "https://127.0.0.1/",
    "https://host.example.org/path",
    "https://host.example.org/?token",
  ]) {
    assert.throws(() => exportCommunity({ ...config, base }));
  }
  assert.throws(
    () =>
      exportCommunity({ ...config, paths: [...config.paths, ...config.paths] }),
    /duplicate/,
  );
  const revoked = [
    { id: sample.entry.manifest.id, version: sample.entry.manifest.version },
  ];
  assert.throws(() => exportCommunity({ ...config, revoked }), /Revoked/);
  const { directory, publicKey } = exportCommunity({
    ...config,
    paths: [],
    revoked,
  });
  const envelope = JSON.parse(readFileSync(join(directory, "v1/catalog.json")));
  assert.deepEqual(verifyCatalog(envelope, publicKey).revoked, revoked);
});
