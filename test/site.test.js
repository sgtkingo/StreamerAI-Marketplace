import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { collect, payload } from "../scripts/catalog.js";
import { render } from "../scripts/build.js";

test("the public catalog contains every package and distinguishes built-ins from approved downloads", () => {
  const { plugins } = JSON.parse(payload(collect()));
  const html = render(plugins);
  assert.equal(
    (html.match(/class="primary">Install/g) ?? []).length,
    plugins.length,
  );
  for (const id of ["webshare", "hellspy"]) {
    assert.match(
      html,
      new RegExp(
        `data-id="${id}"[^>]+data-publisher="community"[^>]+data-version=""`,
      ),
    );
  }
  for (const id of ["local-files", "cloudflare-sync"]) {
    assert.match(
      html,
      new RegExp(
        `data-id="${id}"[^>]+data-publisher="official"[^>]+data-version=""`,
      ),
    );
  }
  for (const [, path] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
    assert.ok(statSync(new URL("../site/" + path, import.meta.url)).isFile());
  }
  assert.doesNotMatch(
    html,
    /<script[^>]+src="https?:|<img[^>]+src="https?:|<iframe/,
  );
  const headers = readFileSync(
    new URL("../site/_headers", import.meta.url),
    "utf8",
  );
  assert.match(headers, /connect-src 'none'/);
  assert.match(headers, /Referrer-Policy: no-referrer/);
});

test("community labels, descriptions and names are always rendered as text", () => {
  const html = render([
    {
      publisher: "community",
      manifest: {
        id: "my-subtitles",
        version: "1.2.3",
        category: "subtitle",
        permissions: { origins: [] },
        name: 'Fake" onclick="alert(1)',
        author: "<img src=anything onerror=alert(1)>",
        description: "<script>alert(1)</script>$&",
      },
    },
  ]);
  assert.doesNotMatch(html, /" onclick=|<img src=anything|<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;\$&amp;/);
});
