# Run your own community catalog

You can test a CLI-built package in a household independently of the official deployment. This works with GitHub Pages or another public static HTTPS host. The server requires a public DNS name, the default HTTPS port and direct access to the files without credentials or redirects.

## 1. Prepare the package and key

Build your package using the [CLI instructions](../README.md#publish-a-service). A community export reads the exact files you provide. It marks every service as community-published.

Keep a dedicated Ed25519 signing key outside both repositories. Use the same key for future updates and protect its backup. For a first private test, the following command generates a PKCS#8 PEM with Node.js. The exclusive file flag prevents replacing an existing key. Set appropriate filesystem permissions for your account.

```sh
node -e "require('node:fs').writeFileSync('../demo-catalog.pem',require('node:crypto').generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600})"
```

## 2. Export a signed feed

Run the following command in this checkout. Replace the example URL with the **final public root** of your site including any project path and the trailing slash. Supply one or more package files.

```sh
npm run export:community -- https://your-name.github.io/cinema/ ../demo-catalog.pem ../my-captions/dist/my-captions-1.0.0.streamer.json
```

The command prints the export directory, catalog URL, public signing key and expiration time. It does not upload anything. The output contains only the packages and the verified signed envelope.

```text
community-dist/<revision>/
  v1/catalog.json
  packages/my-captions-1.0.0.streamer.json
```

Publish the **contents** of that one revision directory at the chosen HTTPS root. For a project site, the final catalog address in this example is `https://your-name.github.io/cinema/v1/catalog.json`. Check that it serves the JSON directly and that package URLs return the original bytes. Keep the signing key private.

## 3. Add the repository

Open **Administration → Services → Marketplace → Manage repositories** as the household owner. Enter a short unused ID such as `my-community`, the printed `catalogUrl` and the Base64 `publicKey`. If another person operates the catalog, confirm their key independently before trusting it. Confirm the trust checkbox and choose **Add repository**. Review the publisher, requested access and version before installing.

Each export is valid for 14 days. Renew the feed before expiration using the same address and key. Include all wanted packages each time. Increment the version of any modified package. Keep withdrawals in `catalog/revoked.json` in your own checkout and exclude those versions when exporting. A feed with only withdrawals is supported. Publish the new files together and refresh the repository in StreamerAI.
