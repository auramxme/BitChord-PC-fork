/**
 * Spectrima compatibility addon for BitChord.
 *
 * Deploy as a Cloudflare Worker (or adapt the standard Fetch handler to another
 * serverless runtime). This exposes BitChord's /manifest.json, /search and
 * /stream routes while calling Spectrima's public web API.
 *
 * Playback URLs are intentionally resolved on demand and never cached: the
 * upstream URL is temporary. Upstream 429 responses are passed through.
 */
const API_ORIGIN = 'https://api.spectrima.org';

type JsonObject = Record<string, unknown>;

const json = (value: unknown, status = 200): Response =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

async function upstream(path: string): Promise<Response> {
  return fetch(new URL(path, API_ORIGIN), {
    method: 'GET',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
}

function errorResponse(status: number, message: string, retryAfter?: string | null): Response {
  const response = json({ error: message }, status);
  if (retryAfter) response.headers.set('retry-after', retryAfter);
  return response;
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET') {
      return errorResponse(405, 'Method not allowed');
    }

    const url = new URL(request.url);
    const segments = url.pathname.split('/').filter(Boolean);

    if (url.pathname === '/manifest.json') {
      return json({
        id: 'org.spectrima.addon',
        name: 'Spectrima',
        version: '1.0.0',
        description: 'Independent Spectrima catalog search and playback service.',
        resources: ['search', 'stream'],
        allowDownloads: false,
        settings: [],
      });
    }

    if (url.pathname === '/search') {
      const query = (url.searchParams.get('q') ?? '').trim();
      if (!query) return json({ tracks: [] });
      if (query.length > 200) return errorResponse(400, 'Search query is too long');

      let response: Response;
      try {
        response = await upstream(
          '/api/catalog/search/tracks?limit=10&q=' + encodeURIComponent(query),
        );
      } catch {
        return errorResponse(502, 'Spectrima search is unavailable');
      }
      if (!response.ok) {
        return errorResponse(response.status, response.status === 429
          ? 'Spectrima rate limit reached; try again later'
          : `Spectrima search returned HTTP ${response.status}`, response.headers.get('retry-after'));
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return errorResponse(502, 'Spectrima returned invalid search JSON');
      }
      const sourceTracks = isObject(payload) && Array.isArray(payload.tracks)
        ? payload.tracks
        : [];
      const tracks = sourceTracks.filter(isObject).flatMap((track) => {
        const id = asString(track.trackId) || asString(track.id);
        const title = asString(track.title);
        if (!id || !title || track.playable === false) return [];
        const names = Array.isArray(track.artistNames)
          ? track.artistNames.filter((name): name is string => typeof name === 'string' && !!name.trim())
          : [];
        const artist = names.join(', ') || (
          Array.isArray(track.artists)
            ? track.artists.map((item) => isObject(item) ? asString(item.displayName) || asString(item.name) : '').filter(Boolean).join(', ')
            : ''
        );
        const durationMs = typeof track.duration === 'number' ? track.duration : Number.NaN;
        return [{
          id,
          title,
          artist,
          album: asString(track.albumTitle),
          duration: Number.isFinite(durationMs) && durationMs > 0 ? durationMs / 1000 : null,
          artworkURL: asString(track.artwork) || null,
          format: 'FLAC',
          audioQuality: 'LOSSLESS',
        }];
      });
      return json({ tracks });
    }

    if (segments.length === 2 && segments[0] === 'stream') {
      // URL.pathname retains percent-encoding. Decode exactly once before
      // encoding the ID for Spectrima, otherwise BitChord's %3A becomes %253A.
      let trackId: string;
      try {
        trackId = decodeURIComponent(segments[1] ?? '');
      } catch {
        return errorResponse(400, 'Invalid track ID encoding');
      }
      if (!trackId || trackId.length > 300) return errorResponse(400, 'Invalid track ID');

      let response: Response;
      try {
        response = await upstream(
          '/api/v2/play/' + encodeURIComponent(trackId) + '?q=lossless',
        );
      } catch {
        return errorResponse(502, 'Spectrima playback lookup is unavailable');
      }
      if (!response.ok) {
        return errorResponse(response.status, response.status === 429
          ? 'Spectrima rate limit reached; try again later'
          : response.status === 404
            ? 'Track not found'
            : `Spectrima playback lookup returned HTTP ${response.status}`, response.headers.get('retry-after'));
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return errorResponse(502, 'Spectrima returned invalid playback JSON');
      }
      if (!isObject(payload) || !asString(payload.url)) {
        return errorResponse(404, 'No playable stream was returned');
      }

      // Spectrima returns a relative /api/media/audio/... URL. It is temporary:
      // resolve it now and do not cache the token or playback response.
      let mediaUrl: URL;
      try {
        mediaUrl = new URL(asString(payload.url), API_ORIGIN);
      } catch {
        return errorResponse(502, 'Spectrima returned an invalid media URL');
      }
      if (mediaUrl.origin !== API_ORIGIN || !mediaUrl.pathname.startsWith('/api/media/audio/')) {
        return errorResponse(502, 'Spectrima returned an unexpected media host or path');
      }

      return json({
        url: mediaUrl.toString(),
        format: asString(payload.format) || 'flac',
        codec: asString(payload.codec) || 'flac',
        mimeType: 'audio/flac',
        quality: 'LOSSLESS',
        bitrate: typeof payload.bitrate === 'number' ? payload.bitrate : undefined,
        encrypted: false,
      });
    }

    return errorResponse(404, 'Not found');
  },
};
