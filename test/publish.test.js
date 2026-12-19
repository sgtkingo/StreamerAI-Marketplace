import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";
import { payload, REPO, signedCatalog } from "../scripts/catalog.js";
import { checkBuild, publish } from "../scripts/publish.js";
import { sample } from "../fixtures/sample.js";

const commit = "b".repeat(40);
const catalog = { assets: [sample], revoked: [] };
const { bytes, tag, filename } = sample;

test("publication verifies the signed catalog against the source checkout", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pin = publicKey
    .export({ type: "spki", format: "der" })
    .toString("base64");
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  const envelope = signedCatalog(payload(catalog), pem, pin);
  checkBuild(catalog, envelope, pin);
  assert.throws(
    () => checkBuild({ ...catalog, assets: [] }, envelope, pin),
    /matches/,
  );
  assert.throws(
    () =>
      checkBuild(
        { ...catalog, revoked: [{ id: "another-service", version: "2.0.0" }] },
        envelope,
        pin,
      ),
    /matches/,
  );
});
const ok = (stdout = "") => ({ status: 0, stdout: Buffer.from(stdout) });
const missing = { status: 1, stderr: "gh: Not Found (HTTP 404)" };
const existing = ok(
  JSON.stringify({ tag_name: tag, draft: false, prerelease: false }),
);

function fakeGitHub({ lookup = missing, asset = bytes, head = commit } = {}) {
  const commands = [];
  function gh(args) {
    commands.push(args);
    if (args[0] === "api") {
      if (args[1] === `repos/${REPO}/commits/main`) return ok(head + "\n");
      assert.equal(args[1], `repos/${REPO}/releases/tags/${tag}`);
      return lookup;
    }
    assert.equal(args[2], tag);
    assert.equal(args[args.indexOf("--repo") + 1], REPO);
    if (args[1] === "create") {
      assert.equal(args[args.indexOf("--target") + 1], commit);
      assert.ok(args[3].endsWith(filename));
      assert.deepEqual(readFileSync(args[3]), bytes);
      return ok();
    }
    assert.equal(args[1], "download");
    assert.equal(args[args.indexOf("--pattern") + 1], filename);
    return ok(asset);
  }
  return { gh, commands };
}

test("new releases pin the approved commit and round-trip the exact package", () => {
  const { gh, commands } = fakeGitHub();
  publish(catalog, commit, gh);
  assert.deepEqual(
    commands.map((args) => args[0]),
    ["api", "api", "release", "release"],
  );
  assert.equal(commands.at(-1)[1], "download");
});

test("a catalog refresh verifies the release without overwriting it", () => {
  const { gh, commands } = fakeGitHub({ lookup: existing });
  publish(catalog, commit, gh);
  assert.ok(!commands.some((args) => args.includes("create")));
});

test("release mismatches, API failures, drafts and stale commits abort publication", () => {
  for (const scenario of [
    { lookup: existing, asset: "changed" },
    { lookup: { status: 1, stderr: "HTTP 502" } },
    { lookup: ok(JSON.stringify({ tag_name: tag, draft: true })) },
    { head: "c".repeat(40) },
  ]) {
    const { gh, commands } = fakeGitHub(scenario);
    assert.throws(() => publish(catalog, commit, gh));
    assert.ok(!commands.some((args) => args.includes("create")));
  }
});
