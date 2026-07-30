import { cached } from '../cache.js';

const BASE = 'https://itunes.apple.com/search';

/**
 * iTunes Search API needs no key and no auth, and still reliably returns
 * 30-second preview clips + high-res artwork — both of which Spotify has
 * locked away for new apps. Used here purely as a metadata/playback layer;
 * Last.fm remains the source of recommendation logic.
 */
export async function lookupTrackMedia(artist, track) {
  const term = `${artist} ${track}`;
  const cacheKey = `itunes:${term.toLowerCase()}`;
  return cached(cacheKey, async () => {
    const url = new URL(BASE);
    url.searchParams.set('term', term);
    url.searchParams.set('media', 'music');
    url.searchParams.set('entity', 'song');
    url.searchParams.set('limit', '3');

    try {
      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const data = await res.json();
      const best = data?.results?.[0];
      if (!best) return null;
      return {
        artworkUrl: best.artworkUrl100?.replace('100x100', '400x400') || null,
        previewUrl: best.previewUrl || null,
        durationMs: best.trackTimeMillis || null,
        itunesUrl: best.trackViewUrl || null,
      };
    } catch {
      return null;
    }
  });
}
