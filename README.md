# StreamerAI Marketplace

Browse official and community services on one page. The household owner reviews the requested version and permissions in [StreamerAI](https://github.com/sgtkingo/StreamerAI) before installation. The public website runs on **Cloudflare Workers Static Assets**. Packages are versioned files in **GitHub Releases**. Neither an account database nor an API server is required for the catalog.

## Open a service in StreamerAI

1. Choose **Install** and enter the address you normally use for your home server, such as `http://cinema.local:8080`. Use the origin only. Leave out paths, account details and tokens.
2. Select **Remember on this device** if you want to reuse that address. **Edit server → Forget server** removes the saved address. The marketplace page handles it entirely in the browser.
3. Choose **Continue to StreamerAI**. Sign in as the household owner, check the publisher and access request, then confirm in Services.

For example, the website opens the following path on the chosen origin.

```text
/admin?tab=services&plugin=caption-check&version=1.0.0&repo=official
```

The repository ID identifies this catalog. Each individual entry carries its own official or community publisher designation. The server independently verifies the catalog and package. A link cannot supply an artifact URL, a trust key or owner approval.

The current application includes several services in its distribution. **Configure** opens the selected card on the home server, for example `/admin?tab=services&bundle=webshare`. The household owner can configure the service or restore the local version if it was removed. Cloud Sync goes directly to Cloud settings. Local folders and data, Cloud Sync and TMDB are classified as official. Webshare and Hellspy are community services. These informational entries live in [bundled.json](catalog/bundled.json) and stay outside the signed download list. AI agents remain in the application.

## Preview locally

Use Node.js 24.7 or later. Package validation, tests and static generation use Node built-ins. The lockfile pins Wrangler for local previews and deployment.

```sh
npm ci --ignore-scripts
npm test
npm run validate
npm run build
npm run check:worker
npm run dev
```

The preview writes a static site into `dist/`. The Worker reads the signed feed from the generated `published` branch and verifies it before serving `/v1/catalog.json`. Local preview packages stay unpublished. Only a protected release can update the feed.

To try a community package on a real household server before the official release, [export a signed custom repository](docs/COMMUNITY.md) and add its URL and public signing key in Services.

## Publish a service

Start with the [StreamerAI CLI](https://github.com/sgtkingo/StreamerAI/tree/main/packages/cli) from a checkout of the main project with its workspace dependencies installed. Run this PowerShell example from the root of your service project and adjust both paths.

```powershell
$cli = (Resolve-Path ../StreamerAI/packages/cli/src/cli.mjs).Path
node $cli validate
node $cli test
node $cli build
node $cli publish --marketplace ../StreamerAI-Marketplace
```

The CLI prepares `plugins/community/<id>.streamer.json` in your local marketplace checkout. For a new project, run `node $cli create my-captions --author "Your name"` in the parent directory first. For an update, increment the version and add `--update` to the publish command.

Run `npm test` and `npm run validate` in the marketplace checkout. Submit a pull request with the [review information](.github/pull_request_template.md). Include your source repository, release tag, licensing terms and a list of the data sent to each requested origin. Keep your package ID and category stable. New public versions must have new version numbers.

### Package types

- **Offline subtitles** use `subtitle-pack` and grant no network access. Include only captions you can redistribute.
- **Subtitle and metadata services** use `http-json`. Declare exactly one HTTPS origin in the permissions. The [SDK](vendor/sdk.mjs) validates the endpoint and public manifest. StreamerAI controls requests at runtime.
- The package limit is 1 MiB. Include JSON data only. Executable packages, external media adapters and AI agents are outside the current marketplace format.

The catalog generator derives the publisher from the reviewed directory, calculates size and SHA-256 from the exact package bytes, and rejects duplicate or reserved IDs. A publisher badge does not independently verify the upstream service.

### Try Caption Check

The [sample package](plugins/official/caption-check.streamer.json) provides English and Czech subtitles for a six-second test clip. Each caption names the current color. You can make the matching clip locally with FFmpeg.

```sh
ffmpeg -f lavfi -i "color=c=red:s=640x360:d=2[r];color=c=green:s=640x360:d=2[g];color=c=blue:s=640x360:d=2[b];[r][g][b]concat=n=3:v=1:a=0" -c:v libx264 -pix_fmt yuv420p "StreamerAI Caption Check (2026).mp4"
```

The subtitle search expects the movie title **StreamerAI Caption Check**, year **2026**, with **en** or **cs** requested. File names alone may differ from the title supplied by a media library.

## Maintain the catalog

See the [delivery plan](docs/PLAN.md) and [publication guide](docs/OPERATIONS.md). The deployment workflow is disabled until explicitly enabled by the repository owner.

The eclipse artwork, application icon and bundled service marks come from the [StreamerAI repository](https://github.com/sgtkingo/StreamerAI). The project uses the [Apache License 2.0](LICENSE).
