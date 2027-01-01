# Spectrima for BitChord

A small HTTP compatibility adapter for BitChord's existing addon protocol. It exposes `/manifest.json`, `/search?q=`, and `/stream/{id}` and calls Spectrima's web API from a server-side Worker.

## Deploy

Requirements: a Cloudflare account with Workers enabled and Node.js 22+.

From the repository root:

```sh
npx wrangler deploy --config addons/spectrima/wrangler.toml
```

After deployment, copy the Worker URL (for example, `https://spectrima-bitchord-addon.<your-subdomain>.workers.dev`) into BitChord's Addons screen as the addon base URL.

## API mapping

- Search: `/api/catalog/search/tracks?limit=10&q=...`
- Playback lookup: `/api/v2/play/{trackId}?q=lossless`
- Spectrima's millisecond duration is converted to seconds for BitChord.
- The playback lookup's temporary relative media URL is resolved against `https://api.spectrima.org` on every stream request. It is not cached.
- The FLAC response is labelled as FLAC/lossless; no unsupported bit depth or sample rate is invented.

## Rate limits and availability

Spectrima's HTTP 429 status and `Retry-After` header are passed through. The adapter does not retry around rate limits, rotate identities, or persist playback tokens. Search results are not cached by this Worker, and stream URLs are always looked up afresh.

This adapter depends on Spectrima's current API behavior, which may change. Use it only in accordance with Spectrima's terms and rights applicable to the content. `allowDownloads: false` is declared in the manifest.
