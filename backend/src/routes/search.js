import { Router } from 'express';
import { searchTrack, searchArtist } from '../services/lastfm.js';
import { lookupTrackMedia } from '../services/itunes.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ tracks: [], artists: [] });

    const [tracks, artists] = await Promise.all([searchTrack(q, 6), searchArtist(q, 4)]);

    const tracksWithMedia = await Promise.all(
      tracks.map(async (t) => {
        const media = await lookupTrackMedia(t.artist, t.name);
        return { ...t, ...media };
      })
    );

    res.json({ tracks: tracksWithMedia, artists });
  } catch (err) {
    next(err);
  }
});

export default router;
