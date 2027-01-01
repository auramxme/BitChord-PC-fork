import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../../../addons/spectrima/worker';
import { parseSearch, parseStream } from './models';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Spectrima addon Worker', () => {
  it('publishes a BitChord-compatible manifest with downloads disabled', async () => {
    const response = await worker.fetch(new Request('https://addon.example/manifest.json'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 'org.spectrima.bitchord',
      resources: ['search', 'stream'],
      allowDownloads: false,
    });
  });

  it('normalizes Spectrima search rows to BitChord fields and seconds', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      tracks: [{
        trackId: 'x:track-1',
        title: 'Example Track',
        artistNames: ['Example Artist'],
        albumTitle: 'Example Album',
        artwork: 'https://cdn.example/cover.jpg',
        duration: 75692,
        playable: true,
      }, {
        id: 'x:unplayable',
        title: 'Unavailable Track',
        playable: false,
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(new Request('https://addon.example/search?q=Example'));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toEqual({
      tracks: [{
        id: 'x:track-1',
        title: 'Example Track',
        artist: 'Example Artist',
        album: 'Example Album',
        duration: 75.692,
        artworkURL: 'https://cdn.example/cover.jpg',
        format: 'FLAC',
        audioQuality: 'LOSSLESS',
      }],
    });
    expect(parseSearch(payload)[0]).toMatchObject({
      id: 'x:track-1',
      artist: 'Example Artist',
      durationSec: 75,
      artwork: 'https://cdn.example/cover.jpg',
    });
    expect(String(upstreamFetch.mock.calls[0]?.[0])).toContain('/api/catalog/search/tracks?limit=10&q=Example');
  });

  it('decodes BitChord path encoding once before calling Spectrima playback', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: '/api/media/audio/temporary-token',
      format: 'flac',
      codec: 'flac',
      bitrate: 858,
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(new Request('https://addon.example/stream/x%3Atrack-1'));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({
      url: 'https://api.spectrima.org/api/media/audio/temporary-token',
      format: 'flac',
      codec: 'flac',
      mimeType: 'audio/flac',
      quality: 'LOSSLESS',
      encrypted: false,
    });
    expect(parseStream(payload)).toMatchObject({
      url: 'https://api.spectrima.org/api/media/audio/temporary-token',
      statedCodec: 'flac',
      mimeType: 'audio/flac',
      kbps: 858,
      isEncrypted: false,
    });
    expect(String(upstreamFetch.mock.calls[0]?.[0])).toContain('/api/v2/play/x%3Atrack-1?q=lossless');
    expect(String(upstreamFetch.mock.calls[0]?.[0])).not.toContain('%253A');
  });

  it('passes Spectrima rate limits and Retry-After through unchanged', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response('rate limited', {
      status: 429,
      headers: { 'retry-after': '30' },
    }));
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(new Request('https://addon.example/search?q=Example'));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
  });

  it('rejects a playback URL outside Spectrima media origin and path', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: 'https://unexpected.example/audio.flac',
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(new Request('https://addon.example/stream/x%3Atrack-1'));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: 'Spectrima returned an unexpected media host or path' });
  });
});
