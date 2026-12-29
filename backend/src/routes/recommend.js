import { Router } from 'express';
import {
  searchTracks,
  searchArtists,
  getRelatedArtists,
  getArtistTop,
  getArtistRadio,
  getTagTracks,
} from '../services/deezer.js';
import { rankCandidates, toResult } from '../services/ranking.js';
import { ApiError } from '../middleware/errorHandler.js';

const router = Router();

// this removes double quotes so they cannot break a Deezer search
const clean = (s) => s.replace(/"/g, '');

// this answers /api/recommendations for an artist (with optional track) or a genre tag
router.get('/', async (req, res, next) => {
  try {
    const artist = String(req.query.artist || '').trim();
    const track = String(req.query.track || '').trim();
    const tag = String(req.query.tag || '').trim();
    const limit = Math.min(Number(req.query.limit) || 24, 40);

    if (!artist && !tag) throw new ApiError(400, 'Provide either an artist (with optional track) or a genre tag.');
    res.json(tag ? await fromTag(tag, limit) : await fromSeed(artist, track, limit));
  } catch (err) {
    next(err);
  }
});

// this finds the artist (and track) the person started from on Deezer
async function resolveSeed(artist, track) {
  if (track) {
    let hits = await searchTracks(`artist:"${clean(artist)}" track:"${clean(track)}"`, 1);
    if (!hits.length) hits = await searchTracks(`${artist} ${track}`, 1);
    if (hits[0]?.artistId) return { id: hits[0].artistId, name: hits[0].artist, track: hits[0].name };
  }
  const [a] = await searchArtists(artist, 1);
  if (!a) throw new ApiError(404, `Couldn't find "${artist}" on Deezer.`);
  return { id: a.id, name: a.name, track: '' };
}

// this builds a playlist from related artists plus Deezer's radio mix
async function fromSeed(artist, track, limit) {
  const seed = await resolveSeed(artist, track);

  const [related, radio] = await Promise.all([
    getRelatedArtists(seed.id, 10).catch(() => []),
    getArtistRadio(seed.id).catch(() => []),
  ]);

  const tops = (
    await Promise.all(
      related.map(async (a) => (await getArtistTop(a, 3).catch(() => [])).map((t) => ({ ...t, matchScore: a.matchScore })))
    )
  ).flat();

  const candidates = [
    ...radio.map((t) => ({ ...t, source: 'radio', matchScore: 0.9, reason: 'Similar sound' })),
    ...tops.map((t) => ({ ...t, source: 'artist_similar_top', reason: 'Similar artist' })),
  ];

  const ranked = rankCandidates({ seedArtist: seed.name, seedTrack: seed.track, candidates, limit });
  return { seed: { artist: seed.name, track: seed.track, tags: [] }, tracks: ranked.map(toResult) };
}

// this builds a playlist for a genre or mood word
async function fromTag(tag, limit) {
  const found = await getTagTracks(tag, 40);
  if (!found.length) throw new ApiError(404, `Couldn't find any music for "${tag}".`);

  const candidates = found.map((t) => ({ ...t, source: 'tag_match', reason: `In "${tag}" playlists` }));
  const ranked = rankCandidates({ seedArtist: '', seedTrack: '', candidates, limit });
  return { seed: { tag }, tracks: ranked.map(toResult) };
}

export default router;