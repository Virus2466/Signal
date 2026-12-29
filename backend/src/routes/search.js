import { Router } from 'express';
import { searchTracks, searchArtists } from '../services/deezer.js';

const router = Router();

// this answers /api/search with matching tracks and artists
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ tracks: [], artists: [] });
    const [tracks, artists] = await Promise.all([searchTracks(q, 6), searchArtists(q, 4)]);
    res.json({ tracks, artists });
  } catch (err) {
    next(err);
  }
});

export default router;