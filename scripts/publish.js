import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collect, payload, REPO, ROOT } from "./catalog.js";
import { verifyCatalog } from "../vendor/sdk.mjs";
import { isDeepStrictEqual } from "node:util";

export function checkBuild(catalog, envelope, pin) {
  const signed = verifyCatalog(envelope, pin);
  const current = JSON.parse(payload(catalog));
  if (
    !isDeepStrictEqual(signed.plugins, current.plugins) ||
    !isDeepStrictEqual(signed.revoked, current.revoked)
  )
    throw new Error("The signed catalog no longer matches the packages.");
}

function command(args) {
  const result = spawnSync("gh", args, {
    maxBuffer: 2 * 1024 * 1024,
    timeout: 90000,
  });
  if (result.error) throw result.error;
  return result;
}

// Issue each package once. Existing tags can only be reused for identical bytes.
export function publish(catalog, commit, gh = command) {
  payload(catalog);
  const head = gh(["api", `repos/${REPO}/commits/main`, "--jq", ".sha"]);
  if (
    head.status !== 0 ||
    !/^[0-9a-f]{40}$/.test(commit) ||
    head.stdout.toString().trim() !== commit
  )
    throw new Error("Publish only the current main commit.");

  for (const { tag, bytes, filename } of catalog.assets) {
    const lookup = gh(["api", `repos/${REPO}/releases/tags/${tag}`]);
    if (lookup.status === 0) {
      const release = JSON.parse(lookup.stdout);
      if (release.draft || release.prerelease || release.tag_name !== tag)
        throw new Error(`Unexpected release for ${tag}`);
    } else if (/\bHTTP 404\b/.test(lookup.stderr.toString())) {
      const dir = mkdtempSync(join(tmpdir(), "streamer-marketplace-"));
      try {
        const path = join(dir, filename);
        writeFileSync(path, bytes, { flag: "wx" });
        const created = gh([
          "release",
          "create",
          tag,
          path,
          "--repo",
          REPO,
          "--target",
          commit,
          "--title",
          tag,
          "--notes",
          "Reviewed StreamerAI service package.",
          "--latest=false",
        ]);
        if (created.status !== 0) throw new Error(`Failed to publish ${tag}`);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    } else {
      throw new Error(`Could not check the existing release for ${tag}`);
    }

    const downloaded = gh([
      "release",
      "download",
      tag,
      "--repo",
      REPO,
      "--pattern",
      filename,
      "--output",
      "-",
    ]);
    if (downloaded.status !== 0 || !bytes.equals(downloaded.stdout))
      throw new Error(
        `Unable to verify ${tag}. Never replace a published version.`,
      );
    console.log(`Verified ${filename}`);
  }
}

if (import.meta.main) {
  if (
    process.env.GITHUB_ACTIONS !== "true" ||
    process.env.GITHUB_REPOSITORY !== REPO ||
    process.env.GITHUB_REF !== "refs/heads/main" ||
    !process.env.GH_TOKEN
  )
    throw new Error("Use the protected Marketplace publication workflow.");
  const catalog = collect();
  checkBuild(
    catalog,
    JSON.parse(readFileSync(join(ROOT, "dist/v1/catalog.json"), "utf8")),
    process.env.MARKETPLACE_PUBLIC_KEY,
  );
  publish(catalog, process.env.GITHUB_SHA);
}
