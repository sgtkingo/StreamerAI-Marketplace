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
  for (const { manifest, publisher } of plugins.filter(
    ({ manifest }) => manifest.category === "media",
  )) {
    assert.equal(publisher, "community");
    const start = html.indexOf(`data-id="${manifest.id}"`);
    const card = html.slice(start, html.indexOf("</article>", start));
    assert.ok(card.includes(`data-version="${manifest.version}"`));
    assert.ok(card.includes(`src="./assets/${manifest.id}.svg"`));
    assert.ok(card.includes(manifest.permissions.origins[0]));
    assert.match(card, /connect your account in StreamerAI/);
    assert.match(card, /data-publisher="community"/);
    assert.doesNotMatch(card, /Community<\/span> · StreamerAI community/);
    assert.match(card, /aria-label="Install /);
  }
  for (const id of ["local-files", "cloudflare-sync", "tmdb"]) {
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

test("direct visitors have a local action and a relative-link fallback without address collection", () => {
  const html = render([]);
  assert.doesNotMatch(
    html,
    /Set server|Server address|Remember on this|type="url"|id="server"/i,
  );
  assert.match(html, /Open on this computer/);
  assert.match(html, /Copy installation link/);
  assert.match(html, /Open installation link/);
  assert.match(html, /Open public marketplace/);
  assert.match(html, /rel="noopener noreferrer"/);
  const script = readFileSync(
    new URL("../site/market.js", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    script,
    /localStorage|sessionStorage|document\.cookie|fetch\(|location\.(assign|replace|search)/,
  );
  assert.match(script, /http:\/\/localhost:8080/);
});
