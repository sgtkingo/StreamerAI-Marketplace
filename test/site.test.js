import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { collect, payload } from "../scripts/catalog.js";
import { render } from "../scripts/build.js";
import { installationPath } from "../site/link.js";

const storage = {
  ftp: /without encryption/,
  ftps: /explicit TLS/,
  sftp: /SSH public host key.*key type and base64 value/,
  nas: /SMB share/,
};

function cardFor(html, id) {
  const cards = html
    .match(/<article\b.*?<\/article>/gs)
    .filter((card) => card.includes(`data-id="${id}"`));
  assert.equal(cards.length, 1, `Expected one ${id} card`);
  return cards[0];
}

test("the public catalog contains every package and distinguishes built-ins from approved downloads", () => {
  const { plugins } = JSON.parse(payload(collect()));
  const html = render(plugins);
  assert.equal(
    (html.match(/class="primary">Install/g) ?? []).length,
    plugins.length + Object.keys(storage).length,
  );
  for (const { manifest, publisher } of plugins.filter(
    ({ manifest }) => manifest.category === "media",
  )) {
    assert.equal(publisher, "community");
    const card = cardFor(html, manifest.id);
    assert.ok(card.includes(`data-version="${manifest.version}"`));
    assert.ok(card.includes(`src="./assets/${manifest.id}.svg"`));
    assert.ok(card.includes(manifest.permissions.origins[0]));
    assert.match(card, /connect your account in StreamerAI/);
    assert.match(card, /data-publisher="community"/);
    assert.doesNotMatch(card, /Community<\/span> · StreamerAI community/);
    assert.match(card, /aria-label="Install /);
  }
  for (const id of ["local-files", "cloudflare-sync", "tmdb"]) {
    const card = cardFor(html, id);
    assert.match(card, /data-publisher="official"/);
    assert.match(card, /data-version=""/);
    assert.match(card, /class="release">Included</);
    assert.match(card, /class="configure">Configure/);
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

test("optional official storage cards select the host bundle without a catalog download", () => {
  const { plugins } = JSON.parse(payload(collect()));
  const html = render(plugins);
  assert.match(html, /<button[^>]+data-category="network-storage"/);
  const section = html.match(
    /<section id="network-storage"[^>]*>(.*?)<\/section>/s,
  )[1];
  assert.equal(
    (section.match(/<article /g) ?? []).length,
    Object.keys(storage).length,
  );
  for (const [id, details] of Object.entries(storage)) {
    assert.equal(
      plugins.some(({ manifest }) => manifest.id === id),
      false,
    );
    const card = cardFor(html, id);
    assert.ok(section.includes(card));
    assert.match(card, /data-publisher="official"/);
    assert.match(card, /data-category="media"/);
    assert.match(card, /data-group="network-storage"/);
    assert.match(card, /class="release">Optional</);
    assert.ok(card.includes(`aria-label="Install ${id.toUpperCase()}"`));
    assert.ok(card.includes(`src="./assets/${id}.svg"`));
    assert.match(card, details);
    const version = card.match(/data-version="([^"]*)"/)[1];
    assert.equal(
      installationPath({ id, version }),
      `/admin?tab=services&bundle=${id}`,
    );
  }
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
