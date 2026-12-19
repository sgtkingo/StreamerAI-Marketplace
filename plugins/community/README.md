# Community contributions

Add your CLI-built package as `plugins/community/<id>.streamer.json`. Submit the package only. The publication workflow derives the community badge from this directory. Keep source code in your own public repository and link it in the pull request with the release tag, license, privacy notes and test instructions.

Each update must increment the version and explain any permission changes. Only include media or captions you can redistribute under this repository's license. Credentials, third-party executables and installation scripts cannot be distributed here.

The `webshare` and `hellspy` IDs select media protocols provided by StreamerAI. Their packages declare search limits and capabilities. The SDK checks the exact protocol, permissions and capability flags. Only the main catalog accepts these packages as community contributions. The custom catalog exporter rejects them.
