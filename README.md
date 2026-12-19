# StreamerAI Marketplace

**[Open the public Marketplace](https://marketplace.streamer-ai.workers.dev/)**

Browse official and community services together. Each listing shows who publishes it. Choose **Install** or **Configure** to continue in [StreamerAI](https://github.com/sgtkingo/StreamerAI). The household owner reviews the version and permissions before approving an installation.

## Where the Marketplace runs

| What you need | Where to find it |
| --- | --- |
| Public website | [marketplace.streamer-ai.workers.dev](https://marketplace.streamer-ai.workers.dev/) runs on Cloudflare Workers Static Assets. In the Cloudflare dashboard, open **Workers & Pages → marketplace**. |
| Signed catalog for StreamerAI | The Cloudflare Worker reads the [published branch](https://github.com/sgtkingo/StreamerAI-Marketplace/tree/published), checks the signature and expiry, and serves [catalog.json](https://marketplace.streamer-ai.workers.dev/v1/catalog.json). |
| Downloadable packages | [GitHub Releases](https://github.com/sgtkingo/StreamerAI-Marketplace/releases) hosts the versioned files that StreamerAI downloads during installation. |

## Open a service in StreamerAI

In StreamerAI, go to **Administration → Services → Marketplace** and choose **Open public marketplace**. When the website shows **StreamerAI tab linked**, choose a service. StreamerAI opens its review screen in the original tab. The marketplace closes after the tab acknowledges the selection. Only the household owner can approve an installation.

If you came directly to this website or closed the original tab, choose **Install** or **Configure** to see two options.

- **Open on this computer** opens the local StreamerAI installation at `http://localhost:8080`.
- **Copy installation link** copies the exact relative path. In **Services → Marketplace → Open installation link**, paste it to continue on any StreamerAI server. If clipboard access is unavailable, the dialog selects the plain path for manual copying.

No server address is requested or stored. The website never scans the network. A browser tab opened from StreamerAI uses `#streamer` to send a readiness message to its opener. It only returns a selection to that same window at the first valid HTTP(S) origin that acknowledged it. The exchange carries a relative path like this.

```text
/admin?tab=services&plugin=caption-check&version=1.0.0&repo=official
```

The repository ID identifies this catalog. Each individual entry carries its own official or community publisher designation. The server independently verifies the catalog and package. A link cannot supply an artifact URL, a trust key or owner approval.

Webshare and Hellspy are community packages in the signed catalog. The household server provides their supported protocols. Sign in only inside StreamerAI.

### Services supplied by your server

Local folders and data, Cloud Sync and TMDB come preinstalled. **Configure** opens the selected card, such as `/admin?tab=services&bundle=local-files`. Cloud Sync opens Cloud settings directly.

Under **Network storage** or **Stream sources**, choose **Install** for the protocol your storage supports. The link opens the owner's review screen. Enter storage addresses and credentials only in StreamerAI.

| Optional official service | Choose it for                                                                                 | Installation link                 |
| ------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------- |
| FTP                       | A trusted network where unencrypted passwords and file transfers are acceptable               | `/admin?tab=services&bundle=ftp`  |
| FTPS                      | An FTP server with explicit TLS                                                               | `/admin?tab=services&bundle=ftps` |
| SFTP                      | Enter the verified SSH public host key (type and base64 value) supplied by the administrator. | `/admin?tab=services&bundle=sftp` |
| NAS                       | A shared folder accessible over SMB                                                           | `/admin?tab=services&bundle=nas`  |

Both preinstalled and optional services in [bundled.json](catalog/bundled.json) use the version supplied by the household server. They stay outside the signed download list. The catalog reserves their IDs so packages cannot replace them. AI agents remain in the application.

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
- **Media services** use `media-service` to select the server's approved Webshare or Hellspy protocol. These entries are available only in the main catalog. Custom repositories cannot supply them.
- The package limit is 1 MiB. Include JSON data only. Executable packages, arbitrary media protocols and AI agents are outside the current marketplace format.

The catalog generator derives the publisher from the reviewed directory, calculates size and SHA-256 from the exact package bytes, and rejects duplicate or reserved IDs. A publisher badge does not independently verify the upstream service.

### Try Caption Check

The [sample package](plugins/official/caption-check.streamer.json) provides English and Czech subtitles for a six-second test clip. Each caption names the current color. You can make the matching clip locally with FFmpeg.

```sh
ffmpeg -f lavfi -i "color=c=red:s=640x360:d=2[r];color=c=green:s=640x360:d=2[g];color=c=blue:s=640x360:d=2[b];[r][g][b]concat=n=3:v=1:a=0" -c:v libx264 -pix_fmt yuv420p "StreamerAI Caption Check (2026).mp4"
```

The subtitle search expects the movie title **StreamerAI Caption Check**, year **2026**, with **en** or **cs** requested. File names alone may differ from the title supplied by a media library.

## Maintain the catalog

The [Publish marketplace workflow](.github/workflows/publish.yml) publishes packages to GitHub Releases and updates the signed catalog after verifying the downloads. It deploys the website to Cloudflare only when a dedicated Cloudflare API token is configured.

**A successful catalog update can leave the website unchanged.** If the live catalog lists a new service but the website still shows the old card, check the Cloudflare deployment step. Follow the [publication guide](docs/OPERATIONS.md) to deploy the reviewed site manually with Wrangler when needed.

See the [delivery plan](docs/PLAN.md) for project milestones.

The eclipse artwork, application icon and most bundled service marks come from the [StreamerAI repository](https://github.com/sgtkingo/StreamerAI). The SFTP icon is original to this catalog. The project uses the [Apache License 2.0](LICENSE).
