import assert from "node:assert/strict";
import test from "node:test";
import { installationPath } from "../site/link.js";

test("download links select an exact catalog version and cannot add actions", () => {
  for (const id of ["webshare", "hellspy", "caption-check"]) {
    assert.equal(
      installationPath({
        id,
        version: "1.0.0",
        repo: "untrusted",
        action: "install",
        artifact: { url: "https://other.invalid/private" },
      }),
      `/admin?tab=services&plugin=${id}&version=1.0.0&repo=official`,
    );
  }
});

test("preinstalled and optional bundles use the local release and cloud settings", () => {
  for (const id of ["local-files", "tmdb", "ftp", "ftps", "sftp", "nas"]) {
    assert.equal(
      installationPath({ id, version: "" }),
      "/admin?tab=services&bundle=" + id,
    );
  }
  assert.equal(
    installationPath({ id: "cloudflare-sync", version: "" }),
    "/admin?tab=cloud",
  );
});

test("malformed IDs, missing versions and arbitrary URLs never become links", () => {
  for (const plugin of [
    { id: "foo&install=true", version: "1.0.0" },
    { id: "https://other.invalid", version: "1.0.0" },
    { id: "../tmdb", version: "" },
    { id: "foo", version: "latest" },
    { version: "1.0.0" },
    { id: "foo" },
    { id: "foo", version: "01.0.0" },
    { id: "foo", version: "1.0.0&confirm=yes" },
    {},
  ])
    assert.throws(() => installationPath(plugin));
});
