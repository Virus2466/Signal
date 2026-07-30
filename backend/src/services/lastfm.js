import { cached } from '../cache.js';
import { ApiError } from '../middleware/errorHandler.js';

const BASE = 'https://ws.audioscrobbler.com/2.0/';

async function call(method, params = {}) {
  const key = process.env.LASTFM_API_KEY;
  if (!key) {
    throw new ApiError(
      500,
      'The server is missing a Last.fm API key. Add LASTFM_API_KEY to backend/.env.'
    );
  }

  const url = new URL(BASE);
  url.searchParams.set('method', method);
  url.searchParams.set('api_key', key);
  url.searchParams.set('format', 'json');
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });

  const cacheKey = url.toString();
  return cached(cacheKey, async () => {
    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new ApiError(502, `Last.fm request failed (${res.status}).`);
    }
    const data = await res.json();
    if (data.error) {
      // Last.fm returns 200 with an `error` field on bad params.
      throw new ApiError(400, data.message || 'Last.fm rejected that request.');
    }
    return data;
  });
}

export async function searchTrack(query, limit = 8) {
  const data = await call('track.search', { track: query, limit });
  const matches = data?.results?.trackmatches?.track || [];
  return matches.map((t) => ({
    name: t.name,
    artist: t.artist,
    listeners: Number(t.listeners) || 0,
  }));
}

export async function searchArtist(query, limit = 8) {
  const data = await call('artist.search', { artist: query, limit });
  const matches = data?.results?.artistmatches?.artist || [];
  return matches.map((a) => ({
    name: a.name,
    listeners: Number(a.listeners) || 0,
  }));
}

export async function getSimilarTracks(artist, track, limit = 40) {
  const data = await call('track.getsimilar', { artist, track, limit, autocorrect: 1 });
  const items = data?.similartracks?.track || [];
  return items.map((t) => ({
    name: t.name,
    artist: t.artist?.name || t.artist,
    matchScore: Number(t.match) || 0,
    playcount: Number(t.playcount) || 0,
  }));
}

export async function getSimilarArtists(artist, limit = 15) {
  const data = await call('artist.getsimilar', { artist, limit, autocorrect: 1 });
  const items = data?.similarartists?.artist || [];
  return items.map((a) => ({
    name: a.name,
    matchScore: Number(a.match) || 0,
  }));
}

export async function getArtistTopTracks(artist, limit = 6) {
  const data = await call('artist.gettoptracks', { artist, limit, autocorrect: 1 });
  const items = data?.toptracks?.track || [];
  return items.map((t) => ({
    name: t.name,
    artist: t.artist?.name || artist,
    playcount: Number(t.playcount) || 0,
  }));
}

export async function getTrackTopTags(artist, track, limit = 6) {
  const data = await call('track.gettoptags', { artist, track, autocorrect: 1 });
  const items = data?.toptags?.tag || [];
  return items
    .map((t) => t.name?.toLowerCase())
    .filter(Boolean)
    .slice(0, limit);
}

export async function getTagTopTracks(tag, limit = 20) {
  const data = await call('tag.gettoptracks', { tag, limit });
  const items = data?.tracks?.track || [];
  return items.map((t) => ({
    name: t.name,
    artist: t.artist?.name || t.artist,
  }));
}

export async function getTrackInfo(artist, track) {
  const data = await call('track.getinfo', { artist, track, autocorrect: 1 });
  const info = data?.track;
  if (!info) return null;
  return {
    name: info.name,
    artist: info.artist?.name,
    listeners: Number(info.listeners) || 0,
    playcount: Number(info.playcount) || 0,
    tags: (info.toptags?.tag || []).map((t) => t.name?.toLowerCase()).filter(Boolean),
  };
}
