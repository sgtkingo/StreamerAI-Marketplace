import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import bundled from "../catalog/bundled.json" with { type: "json" };
import { verifyCatalog } from "../vendor/sdk.mjs";
import { collect, payload, REPO, ROOT, signedCatalog } from "./catalog.js";

const categories = {
  metadata: "Movie database",
  media: "Stream source",
  "network-storage": "Network storage",
  subtitle: "Subtitles",
  sync: "Sync",
};

function escape(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function card({
  id,
  name,
  author,
  publisher,
  description,
  category,
  version,
  permissions,
  optional,
  group = "",
  setup = "",
}) {
  const install = Boolean(version || optional);
  const action = install ? "Install" : "Configure";
  const release = version ? "v" + version : optional ? "Optional" : "Included";
  const heading = group ? "h3" : "h2";
  const icon =
    !version || ["webshare", "hellspy"].includes(id)
      ? id
      : category === "subtitle"
        ? "subtitle"
        : "generic";
  const badge = publisher === "official" ? "Official" : "Community";
  const byline =
    publisher === "community" && author === "StreamerAI community"
      ? "<span>StreamerAI community</span>"
      : `<span>${badge}</span> · ${escape(author)}`;
  const access = !version
    ? setup
    : category === "media"
      ? "Uses " +
        permissions.origins[0] +
        ". Review access and connect your account in StreamerAI."
      : permissions?.origins.length
        ? "Requests access to " + permissions.origins[0] + "."
        : "Works offline without network access.";
  const url = version
    ? `https://github.com/${REPO}/blob/main/plugins/${publisher}/${id}.streamer.json`
    : "https://github.com/sgtkingo/StreamerAI";
  return `<article data-id="${id}" data-category="${category}" data-publisher="${publisher}"
    data-version="${version ?? ""}" data-access="${escape(access)}" data-group="${escape(group)}">
    <div class="top">
      <img width="48" height="48" alt="" src="./assets/${icon}.svg" />
      <div>
        <${heading}>${escape(name)}</${heading}>
        <div class="byline">${byline}</div>
      </div>
    </div>
    <p>${escape(description)}</p>
    <div class="row">
      <div>
        <small>${categories[group || category]}</small>
        <a href="${url}" aria-label="${release} · View ${escape(name)} on GitHub"><span class="release">${release}</span> ↗</a>
      </div>
      <button type="button" aria-haspopup="dialog" aria-label="${action} ${escape(name)}"
        class="${install ? "primary" : "configure"}">${action}
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${install ? "M12 5v14M5 12h14" : "M5 12h14m-6-6 6 6-6 6"}"/></svg>
      </button>
    </div>
  </article>`;
}

export function render(plugins) {
  const services = [
    ...plugins.map(({ manifest, publisher }) => ({ ...manifest, publisher })),
    ...bundled.filter(({ group }) => group !== "network-storage"),
  ];
  const storage = bundled.filter(({ group }) => group === "network-storage");
  return readFileSync(join(ROOT, "site/index.html"), "utf8")
    .replace("<!--CARDS-->", () => services.map(card).join("\n"))
    .replace("<!--STORAGE-->", () => storage.map(card).join("\n"));
}

export function build({ release = false, env = process.env } = {}) {
  const bytes = payload(collect());
  const envelope = release
    ? signedCatalog(
        bytes,
        env.MARKETPLACE_SIGNING_KEY,
        env.MARKETPLACE_PUBLIC_KEY,
      )
    : null;
  const { plugins } = envelope
    ? verifyCatalog(envelope, env.MARKETPLACE_PUBLIC_KEY)
    : JSON.parse(bytes);
  const out = join(ROOT, "dist");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const asset of [
    "assets",
    "style.css",
    "market.js",
    "link.js",
    "_headers",
  ])
    cpSync(join(ROOT, "site", asset), join(out, asset), { recursive: true });
  writeFileSync(join(out, "index.html"), render(plugins));
  if (envelope) {
    mkdirSync(join(out, "v1"));
    writeFileSync(join(out, "v1/catalog.json"), JSON.stringify(envelope));
  }
}

if (import.meta.main) {
  const release = process.argv.includes("--release");
  build({ release });
  console.log(
    release
      ? "Signed marketplace ready."
      : "Preview ready in dist/ (catalog signing disabled).",
  );
}
