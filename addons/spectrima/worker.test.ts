import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './worker';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('standalone Spectrima addon service', () => {
  it('serves independent addon metadata', async () => {
    const response = await worker.fetch(new Request('https://addon.example/manifest.json'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 'org.spectrima.addon',
      name: 'Spectrima',
      resources: ['search', 'stream'],
      allowDownloads: false,
    });
  });

  it('normalizes catalog results and skips unavailable tracks', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      tracks: [
        {
          trackId: 'x:track-1',
          title: 'Example Track',
          artistNames: ['Example Artist'],
          albumTitle: 'Example Album',
          artwork: 'https://cdn.example/cover.jpg',
          duration: 75692,
          playable: true,
        },
        { id: 'x:unplayable', title: 'Unavailable Track', playable: false },
      ],
    }), { status: 200 })));

    const response = await worker.fetch(new Request('https://addon.example/search?q=Example'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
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
  });

  it('encodes track IDs once and returns a fresh media URL', async () => {
    const upstreamFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: '/api/media/audio/temporary-token',
      format: 'flac',
      codec: 'flac',
      bitrate: 858,
    }), { status: 200 }));
    vi.stubGlobal('fetch', upstreamFetch);

    const response = await worker.fetch(new Request('https://addon.example/stream/x%3Atrack-1'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      url: 'https://api.spectrima.org/api/media/audio/temporary-token',
      format: 'flac',
      codec: 'flac',
      mimeType: 'audio/flac',
      quality: 'LOSSLESS',
      encrypted: false,
    });
    expect(String(upstreamFetch.mock.calls[0]?.[0])).toContain('/api/v2/play/x%3Atrack-1?q=lossless');
    expect(String(upstreamFetch.mock.calls[0]?.[0])).not.toContain('%253A');
  });

  it('preserves upstream rate limits', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('rate limited', {
      status: 429,
      headers: { 'retry-after': '30' },
    })));

    const response = await worker.fetch(new Request('https://addon.example/search?q=Example'));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
  });

  it('rejects media URLs outside the Spectrima audio endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      url: 'https://unexpected.example/audio.flac',
    }), { status: 200 })));

    const response = await worker.fetch(new Request('https://addon.example/stream/x%3Atrack-1'));
    expect(response.status).toBe(502);
  });
});
