# Spectrima Addon

An independently deployable Spectrima search and playback service. It runs as a Cloudflare Worker and exposes a small JSON API; it is not bundled into, imported by, or installed automatically by BitChord.

## What it provides

- `GET /manifest.json` — addon metadata.
- `GET /search?q=<query>` — searches Spectrima and normalizes track metadata.
- `GET /stream/<track-id>` — resolves a fresh temporary Spectrima playback URL.
- Lossless/FLAC metadata where Spectrima reports it.
- No caching of temporary playback URLs.
- Upstream HTTP 429 and `Retry-After` are passed through.
- Downloads are disabled.

The API shape is compatible with clients that support this addon protocol. Using it with BitChord, if desired, is a separate manual configuration step; this project does not modify BitChord or install itself into it.

## Requirements

- Node.js 22 or newer
- A Cloudflare account with Workers enabled
- npm

## Run tests

From this directory:

```sh
npm install
npm test
```

## Run locally

```sh
npm run dev
```

Wrangler prints a local URL. Try `/manifest.json` and `/search?q=artist%20track`.

## Deploy

Authenticate Wrangler, then deploy:

```sh
npx wrangler login
npm run deploy
```

The deployed Worker URL is the service's base URL. No BitChord source changes are required.

## Spectrima API behavior

- Search: `/api/catalog/search/tracks?limit=10&q=...`
- Playback lookup: `/api/v2/play/{trackId}?q=lossless`
- Spectrima duration in milliseconds is converted to seconds.
- Relative media URLs are resolved against `https://api.spectrima.org`.
- Temporary playback URLs are looked up for each stream request and are never cached.

## Rate limits, rights, and availability

The service respects Spectrima's rate limits and access controls. It does not retry around 429 responses, rotate identities, or impersonate a browser. Use it only in accordance with Spectrima's terms and the rights applicable to the content. Spectrima may change its API without notice.
