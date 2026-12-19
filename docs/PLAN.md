# Marketplace delivery plan

The public catalog brings official and community services together. The publisher badge applies to a specific reviewed package. The repository ID `official` identifies this catalog even for a community package. The StreamerAI server is the sole installation authority.

1. Establish an origin-only bind link to the owner's Services screen. Keep the server address on-device. Bind to a specific ID and version. Links never start an installation.
2. Accept JSON packages under `plugins/{official,community}`. Validate SDK v1 declarations, exact permissions, slug uniqueness and revocations. Start with an offline subtitle pack. Publish reviewed bytes in GitHub Releases. Sign the catalog with a dedicated Ed25519 key. Keep private keys outside source control.
3. Generate one responsive, searchable static storefront for Cloudflare Workers Static Assets. Webshare and Hellspy are downloadable community packages. Cloud Sync, TMDB and Local folders and data come preinstalled. Group the optional official FTP, FTPS, SFTP and NAS services under Network storage. Select them by bundle ID so the household server supplies the implementation. Agents remain part of StreamerAI.
4. Run read-only checks on pull requests. After review, have a protected workflow publish release assets, sign the catalog and deploy only public files to Cloudflare. Exercise the package handoff, signing and generated site locally before the first release.
5. Before going live, register the marketplace verification key in StreamerAI, provision the deployment environment and review publishing permissions. Release and deployment require owner approval. Add other repositories through the app's separate trust settings.

Future work includes richer service details and additional audited adapter types. Dynamic user features and a database can wait until they are needed.
