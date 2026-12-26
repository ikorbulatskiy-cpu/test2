# Galaxy Resource Extractor

Standalone Node.js web app for collecting publicly reachable static resources from https://galaxy.mobstudio.ru/web/ and uploading them to a GitHub repository.

## Run

```sh
cd tools/galaxy-resource-extractor
npm install
GITHUB_TOKEN=YOUR_TOKEN npm start
```

The token must have repository contents read/write permission for the destination repository. Configure it as a server environment variable; never put it in browser code or commit it.

Optional environment variables:

- `PORT` (default `3030`)
- `GITHUB_OWNER` (default `ikorbulatskiy-cpu`)
- `GITHUB_REPO` (default `test2`)
- `GITHUB_BRANCH` (default `gpt-game-foundation`)
- `GITHUB_ASSET_DIR` (default `gpt/public/assets/galaxy`)
- `MAX_PAGES` (default `12`)
- `MAX_FILES` (default `500`)
- `MAX_FILE_BYTES` (default `20971520`)

The crawler follows same-host public pages and downloads linked static resources from the Galaxy host. It does not sign in, bypass access controls, or retrieve private server-side data. SHA-256 verification is intentionally not performed. Each run writes a JSON report alongside the downloaded assets.

Deploy this directory as a separate Node.js service with its root directory set to `tools/galaxy-resource-extractor`.
