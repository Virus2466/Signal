import { Router } from 'express';
import multer from 'multer';
import os from 'node:os';
import fs from 'node:fs/promises';

import { analyzeAudioFile } from '../services/audioAnalysis.js';
import { getTagTopTracks } from '../services/lastfm.js';
import { rankCandidates } from '../services/ranking.js';
import { lookupTrackMedia } from '../services/itunes.js';
import { ApiError } from '../middleware/errorHandler.js';

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB
  fileFilter: (req, file, cb) => {
    const ok = /audio\/(mpeg|wav|x-wav|mp4|aac|ogg|flac|webm)/.test(file.mimetype);
    cb(ok ? null : new ApiError(415, 'That file type is not supported. Try MP3, WAV, or M4A.'), ok);
  },
});

const router = Router();

router.post('/', upload.single('audio'), async (req, res, next) => {
  try {
    if (!req.file) throw new ApiError(400, 'Attach an audio file under the "audio" field.');

    const limit = Math.min(Number(req.query.limit) || 24, 40);
    const { features, tags , peaks } = await analyzeAudioFile(req.file.path);

    const candidatesByTag = await Promise.all(
      tags.map((tag) => getTagTopTracks(tag, 15).catch(() => []))
    );
    const candidates = candidatesByTag
      .flat()
      .map((t) => ({ ...t, source: 'tag_match', reason: `Matched "${tags[0]}" profile` }));

    const ranked = rankCandidates({ seedArtist: '', seedTrack: '', seedTags: tags, candidates, limit });
    const enriched = await Promise.all(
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

    res.json({ features, tags, peaks ,  tracks: enriched });
  } catch (err) {
    next(err);
  } finally {
    if (req.file) await fs.rm(req.file.path, { force: true });
  }
});

export default router;
