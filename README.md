# Signal

**A music recommendation engine that doesn't fake it.**

Search a track, artist, or genre — or upload a file — and get a playlist
built from real listening data and a from-scratch audio-analysis pipeline.

Full-stack: React/Vite frontend, Node/Express backend. Off-white/grey,
zero-border-radius design, styled like analog audio equipment.

## Features

- Search-based recommendations — seed from a track, artist, or genre/mood tag
- Upload-based recommendations — a real audio-analysis pipeline (tempo,
  energy, brightness, percussiveness) drives the same recommendation engine
- 30-second previews and cover art for every result
- An actual waveform readout of your uploaded file, not decoration
- Every result shows *why* it's there (similar track, similar artist, or
  shared tag) and a match %

## Data & how recommendations work

Spotify's recommendation-related endpoints are locked to grandfathered apps
only as of late 2024, so this uses free alternatives instead: **Last.fm**
for similarity/tag data (real listening behavior, not a black box) and the
**iTunes Search API** for artwork and previews.

**Search path:** resolve the query to a real track, then blend three
signals — direct track similarity, top tracks from similar artists, and
top tracks sharing the seed's genre tags — into one weighted, popularity-
adjusted score. Cap tracks per artist for variety.

**Upload path:** `ffmpeg` (bundled, no install needed) decodes the file;
a from-scratch DSP pipeline extracts BPM, energy, spectral brightness, and
percussiveness, plus an amplitude envelope for the waveform display. A
rule-based lookup maps those features to genre tags, which feed the same
ranking used by search.

**Honest limitation:** the upload tag-mapping is a hand-written heuristic,
not a trained classifier — there's no free equivalent of a proprietary ML
audio model. It's reasonable on genre, not perfect on subtle mood. A
pretrained model (e.g. Essentia) behind a small service is the natural
upgrade if you want to close that gap later.

## Tech stack

| | |
|---|---|
| Frontend | React 18, Vite, hand-rolled CSS |
| Backend | Node.js, Express |
| Data | Last.fm API, iTunes Search API |
| Audio | ffmpeg (`ffmpeg-static`), a from-scratch FFT, `music-tempo` |

## Getting started

Requires **Node.js 18+**. ffmpeg is bundled — nothing to install separately.

```bash
# Backend
cd backend
cp .env.example .env        # paste in your free Last.fm API key
npm install
npm run dev                 # http://localhost:8080

# Frontend — separate terminal
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```


## Known limitations

- Upload genre-tagging is heuristic, not a trained classifier (see above).
- Last.fm/iTunes are free tiers with real rate limits — responses are
  cached 30 minutes by default (`CACHE_TTL_SECONDS`).
- Not every track has an iTunes preview match; those show a disabled play
  button instead of a broken one.
- Audio analysis quality depends on the upload's mix/mastering.

## Ideas for later

- Thumbs up/down feedback that re-ranks results in real time
- Multi-seed playlists (blend a few favorite tracks)
- Persistent saved playlists (needs a real database)
- A trained genre/mood classifier in place of the current heuristic
