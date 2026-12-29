import { cached } from '../cache.js';
import { ApiError } from '../middleware/errorHandler.js';

const BASE = 'https://api.deezer.com';

// this just waits for a bit
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// this calls Deezer, saves the answer, and retries if Deezer says we are going too fast
async function call(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  return cached(url.toString(), async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(url);
      const data = await res.json().catch(() => null);
      if (res.ok && data && !data.error) return data;

      const tooFast = data?.error?.code === 4; // 4 = quota limit
      if (!tooFast) throw new ApiError(502, data?.error?.message || `Deezer request failed (${res.status}).`);
      await sleep(1000 * (attempt + 1));
    }
    throw new ApiError(429, 'Deezer is busy, try again in a moment.');
  });
}

// this turns a Deezer track into the simple shape the rest of the app uses
function toTrack(t, fallbackArtist) {
  return {
    name: t.title_short || t.title,
    artist: t.artist?.name || fallbackArtist?.name,
    playcount: t.rank || 0,
    artworkUrl: t.album?.cover_big || t.album?.cover_medium || null,
    previewUrl: t.preview || null,
    durationMs: t.duration ? t.duration * 1000 : null,
  };
}

// this searches tracks by text
export async function searchTracks(query, limit = 8) {
  const data = await call('/search', { q: query, limit });
  return (data.data || []).map((t) => ({ ...toTrack(t), artistId: t.artist?.id }));
}

// this searches artists by text
export async function searchArtists(query, limit = 5) {
  const data = await call('/search/artist', { q: query, limit });
  return (data.data || []).map((a) => ({ id: a.id, name: a.name, listeners: a.nb_fan || 0 }));
}

// this gets artists that are similar to an artist, best first
export async function getRelatedArtists(artistId, limit = 10) {
  const data = await call(`/artist/${artistId}/related`, { limit });
  return (data.data || []).map((a, i) => ({ id: a.id, name: a.name, matchScore: 1 - i / (limit * 2) }));
}

// this gets the most popular tracks of an artist
export async function getArtistTop(artist, limit = 3) {
  const data = await call(`/artist/${artist.id}/top`, { limit });
  return (data.data || []).map((t) => toTrack(t, artist));
}

// this gets Deezer's own mix of tracks that sound like an artist
export async function getArtistRadio(artistId) {
  const data = await call(`/artist/${artistId}/radio`);
  return (data.data || []).map((t) => toTrack(t));
}

// this finds tracks for a genre or mood word by reading the tracks inside matching playlists
export async function getTagTracks(tag, limit = 40) {
  const found = await call('/search/playlist', { q: tag, limit: 8 });
  const lists = (found.data || []).filter((p) => p.nb_tracks >= 15).slice(0, 3);

  const batches = await Promise.all(
    lists.map((p) =>
      call(`/playlist/${p.id}/tracks`, { limit })
        .then((d) => (d.data || []).map((t) => toTrack(t)))
        .catch(() => [])
    )
  );
  return batches.flat();
}