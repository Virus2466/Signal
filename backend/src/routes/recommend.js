import { Router } from 'express';
import {
  getSimilarTracks,
  getSimilarArtists,
  getArtistTopTracks,
  getTrackTopTags,
  getTagTopTracks,
  getTrackInfo,
} from '../services/lastfm.js';
import { lookupTrackMedia } from '../services/itunes.js';
import { rankCandidates } from '../services/ranking.js';
import { ApiError } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const artist = String(req.query.artist || '').trim();
    const track = String(req.query.track || '').trim();
    const tag = String(req.query.tag || '').trim();
    const limit = Math.min(Number(req.query.limit) || 24, 40);

    if (!artist && !tag) {
      throw new ApiError(400, 'Provide either an artist (with optional track) or a genre tag.');
    }

    const result = tag
      ? await recommendFromTag(tag, limit)
      : await recommendFromSeed(artist, track, limit);

    res.json(result);
  } catch (err) {
    next(err);
  }
});

async function recommendFromSeed(artist, track, limit) {
  let seedArtist = artist;
  let seedTrack = track;

  // Artist-only search: anchor on their most listened track so we still
  // get a real track-similarity graph instead of a shallower artist-only one.
  if (!seedTrack) {
    const [topTrack] = await getArtistTopTracks(artist, 1);
    if (!topTrack) throw new ApiError(404, `Couldn't find enough data for "${artist}".`);
    seedTrack = topTrack.name;
  }

  const info = await getTrackInfo(seedArtist, seedTrack);
  if (info) {
    seedArtist = info.artist || seedArtist;
    seedTrack = info.name || seedTrack;
  }
  const seedTags = (info?.tags || []).slice(0, 3);

  const [directSimilar, similarArtists, tagTracks] = await Promise.all([
    getSimilarTracks(seedArtist, seedTrack, 40).catch(() => []),
    getSimilarArtists(seedArtist, 8).catch(() => []),
    seedTags[0] ? getTagTopTracks(seedTags[0], 15).catch(() => []) : Promise.resolve([]),
  ]);

  const artistTopTracks = (
    await Promise.all(
      similarArtists.slice(0, 8).map(async (a) => {
        const tops = await getArtistTopTracks(a.name, 3).catch(() => []);
        return tops.map((t) => ({ ...t, matchScore: a.matchScore }));
      })
    )
  ).flat();

  const candidates = [
    ...directSimilar.map((t) => ({ ...t, source: 'direct_similar', reason: 'Similar track' })),
    ...artistTopTracks.map((t) => ({ ...t, source: 'artist_similar_top', reason: `Similar artist` })),
    ...tagTracks.map((t) => ({ ...t, source: 'tag_match', reason: `Tagged "${seedTags[0]}"` })),
  ];

  const ranked = rankCandidates({ seedArtist, seedTrack, seedTags, candidates, limit });
  const enriched = await enrichWithMedia(ranked);

  return {
    seed: { artist: seedArtist, track: seedTrack, tags: seedTags },
    tracks: enriched,
  };
}

async function recommendFromTag(tag, limit) {
  const tagTracks = await getTagTopTracks(tag, 60);
  const candidates = tagTracks.map((t) => ({ ...t, source: 'tag_match', reason: `Tagged "${tag}"` }));
  const ranked = rankCandidates({ seedArtist: '', seedTrack: '', seedTags: [tag], candidates, limit });
  const enriched = await enrichWithMedia(ranked);

  return {
    seed: { tag },
    tracks: enriched,
  };
}

async function enrichWithMedia(ranked) {
  return Promise.all(
    ranked.map(async (r) => {
      const media = await lookupTrackMedia(r.artist, r.name).catch(() => null);
      return {
        name: r.name,
        artist: r.artist,
        matchPercent: Math.round(Math.min(r.score, 1) * 100),
        reason: r.reason,
        artworkUrl: media?.artworkUrl || null,
        previewUrl: media?.previewUrl || null,
        durationMs: media?.durationMs || null,
      };
    })
  );
}

export default router;
