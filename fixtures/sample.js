// Kept independent of live entries so withdrawing the last package remains possible.
import { createHash } from "node:crypto";
import { REPO } from "../scripts/catalog.js";

const manifest = {
  schemaVersion: 1,
  sdkVersion: 1,
  id: "fixture",
  name: "Sample",
  author: "Example",
  version: "1.0.0",
  description: "Test captions",
  permissions: { origins: [] },
  category: "subtitle",
};
const adapter = {
  type: "subtitle-pack",
  tracks: [
    {
      title: "Test",
      year: null,
      season: null,
      episode: null,
      language: "cs",
      releaseName: "Test",
      format: "srt",
      content: "1\n00:00:00,000 --> 00:00:02,000\nČervená\n",
    },
  ],
};
const bytes = Buffer.from(JSON.stringify({ manifest, adapter }));
const tag = "fixture-v1.0.0";
const filename = "fixture-1.0.0.streamer.json";

export const sample = {
  tag,
  filename,
  bytes,
  entry: {
    manifest,
    publisher: "community",
    artifact: {
      url: `https://github.com/${REPO}/releases/download/${tag}/${filename}`,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
  },
};
