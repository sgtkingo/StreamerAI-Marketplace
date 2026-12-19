# Validation dependency

`sdk.mjs` is an unmodified source snapshot of [@streamer-ai/sdk](https://github.com/sgtkingo/StreamerAI/tree/main/packages/sdk) v1, from `packages/sdk/src/index.mjs`. Its Apache License 2.0 terms are in [LICENSE](../LICENSE). The same dependency-free parser is used by the CLI and household server.

Until the SDK is publicly distributed, update this copy only from a reviewed StreamerAI revision. Diff it against its source and rerun `npm test` and `npm run validate` before merging. Replace the snapshot with the pinned package once the registry release is available.

This snapshot comes from StreamerAI commit `cc565403d86d5eb50d8fd0884424e27e40da938b`. The SHA-256 digest of the LF-normalized source is `0d9f6160d465baa84b1317f7217552bcee418d16b574fb8888699d590ffa2e41`.
