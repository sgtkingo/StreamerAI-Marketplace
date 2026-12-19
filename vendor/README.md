# Validation dependency

`sdk.mjs` is an unmodified source snapshot of [@streamer-ai/sdk](https://github.com/sgtkingo/StreamerAI/tree/main/packages/sdk) v1, from `packages/sdk/src/index.mjs`. Its Apache License 2.0 terms are in [LICENSE](../LICENSE). The same dependency-free parser is used by the CLI and household server.

Until the SDK is publicly distributed, update this copy only from a reviewed StreamerAI revision. Diff it against its source and rerun `npm test` and `npm run validate` before merging. Replace the snapshot with the pinned package once the registry release is available.

The SHA-256 digest of the LF-normalized source is `5c1ee12033bd8c5858578f4deb54c3ccfa45d2a9409bd4a2e62ef581009750ca`.
