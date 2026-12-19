# Publishing and recovery

## One-time setup

1. Protect `main` with required review and the read-only validation workflow. Review each publisher assignment, external origin, source license and update. Changes to `.github`, `vendor`, the build and site scripts or the lockfile need special scrutiny because publication runs from approved code on `main`. Enable release immutability in GitHub.
2. Create the GitHub environment `marketplace` with the deployment branch restricted to `main`. Configure reviewers according to the release policy. Weekly renewals will also require any configured environment approvals.
3. Generate a dedicated Ed25519 key pair outside the checkout. Back up the private key securely. Use a separate key from the StreamerAI server updater. Save the private PKCS#8 PEM as the environment secret `MARKETPLACE_SIGNING_KEY`. Save the Base64-encoded public SPKI DER as the environment variable `MARKETPLACE_PUBLIC_KEY`.
4. Configure that public pin on the household server as `STREAMERAI_MARKETPLACE_PUBLIC_KEY`. The expected default endpoint is `https://marketplace.streamer-ai.workers.dev/v1/catalog.json`. Set `STREAMERAI_MARKETPLACE_URL` when testing a different official origin. Never send the private signing key to a household or website.
5. Match the public verification key in `wrangler.jsonc` to the environment pin. For automatic storefront deployment configure `CLOUDFLARE_ACCOUNT_ID` and a dedicated `CLOUDFLARE_API_TOKEN`. Without that token, deploy the reviewed storefront from a clean checkout after validation with `npm run build` and `npx wrangler deploy`. The Worker needs no private credentials.
6. Once the release process is approved, set the **repository** variable `MARKETPLACE_ENABLED` to `true`. Invoke **Publish marketplace** on main for the initial launch. Pushes to main and the weekly Tuesday schedule can also run the workflow while it remains enabled.

## Release checks

The publication job tests the reviewed checkout. A separate signing step builds and verifies the catalog with the pinned key. The GitHub release step checks the generated catalog against the source tree and verifies that the commit is still the tip of `main`. It uploads new packages as `<id>-<version>.streamer.json` under tag `<id>-v<version>` and downloads every asset for a byte-for-byte comparison. Existing releases are never replaced. Wrangler deploys the static files only after all checks pass.

The workflow updates only `catalog.json` on the generated `published` branch after release verification. Never edit this branch manually. The Worker reads this fixed source, checks its signature and expiry, and serves the result at `/v1/catalog.json`. GitHub and Cloudflare caches can delay changes for several minutes. Weekly renewals require no Cloudflare token. When deploying manually, rebuild and redeploy the static site after changes to the visible listings, site, Worker or pin.

Check the HTTPS endpoint without redirects after deployment. Verify the payload using the independently pinned public key and install the sample in a test household. A successful deployment should have no private files under `dist/`. Monitor the scheduled workflow and expiration even when no new versions are published. Signed payloads expire after 14 days. Revision numbers are increasing Unix timestamps in whole seconds.

## Withdraw a version

Remove its package or publish a corrected higher version. Add the precise old ID and version to [revoked.json](../catalog/revoked.json). Keep previous withdrawals in the list. For example, an entry could be `{"id":"my-captions","version":"1.0.0"}`. Validate, approve and publish the new revision. A catalog update reaches a household when it next refreshes.

If publication fails, leave the last valid deployment in place. Resolve the cause and issue a new revision. Reusing an old revision may trigger rollback protection. When a released file no longer matches the checkout, investigate first and choose a new version after review. If the signing key is compromised, suspend publication, replace the key and distribute the new public pin independently of the affected catalog.
