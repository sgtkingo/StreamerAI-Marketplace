import assert from "node:assert/strict";
import test from "node:test";
import { installationLink, serverOrigin } from "../site/link.js";

test("the public catalog opens a pinned service in the household owner's administration", () => {
  const link = installationLink(" http://Cinema.LOCAL:8080/ ", {
    id: "local-subtitles",
    version: "1.20.3",
    repo: "untrusted",
    artifact: { url: "https://other.invalid/private" },
  });
  assert.equal(
    link,
    "http://cinema.local:8080/admin?tab=services&plugin=local-subtitles&version=1.20.3&repo=official",
  );
  assert.equal(
    installationLink("https://[::1]:8008"),
    "https://[::1]:8008/admin?tab=services",
  );
  assert.equal(
    installationLink("https://[::1]:8008", null, "cloudflare-sync"),
    "https://[::1]:8008/admin?tab=cloud",
  );
  assert.equal(
    serverOrigin("https://my.example.org:443/"),
    "https://my.example.org",
  );
});

test("shipped services open their local card without requesting a download", () => {
  const server = "https://household.local";
  for (const id of ["webshare", "hellspy", "local-files", "tmdb"]) {
    assert.equal(
      installationLink(server, null, id),
      server + "/admin?tab=services&bundle=" + id,
    );
  }
  for (const id of ["", "webshare&action=install", "../tmdb", null])
    assert.throws(() => installationLink(server, null, id));
});

test("the address must be an HTTP(S) origin without credentials or state", () => {
  for (const address of [
    "",
    "/admin",
    "https:",
    "//other.invalid",
    "javascript:alert(1)",
    "http://user:token@my.example.org",
    "https://@other.invalid",
    "http://my.example.org?secret=1",
    "http://my.example.org/#token",
    "http://my.example.org/../",
    "http://my.example.org/admin",
    "http://my.example.org\\@other.invalid",
    "https://my.example.org:98765",
    "htt\tps://my.example.org",
    "file://localhost",
  ]) {
    assert.throws(() => serverOrigin(address), address);
  }
});

test("bind links cannot provide unpinned versions, arbitrary URLs or extra query fields", () => {
  for (const plugin of [
    { id: "foo&install=true", version: "1.0.0" },
    { id: "https://other.invalid", version: "1.0.0" },
    { id: "foo", version: "latest" },
    { version: "1.0.0" },
    { id: "foo", version: "01.0.0" },
    { id: "foo", version: "1.0.0&confirm=yes" },
    {},
  ]) {
    assert.throws(() => installationLink("https://household.local", plugin));
  }
});
