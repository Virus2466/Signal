const norm = (s) => (s || '').toLowerCase().trim();
const trackKey = (artist, name) => `${norm(artist)}::${norm(name)}`;

// how much we trust each place a candidate came from
const SOURCE_WEIGHT = { radio: 1.0, artist_similar_top: 0.8, tag_match: 0.6 };

// this makes a popularity number between 0 and 1 (Deezer rank goes up to about a million)
function logNorm(n) {
  if (!n || n <= 0) return 0;
  return Math.min(Math.log10(n) / 6, 1);
}

// this scores every candidate, removes repeats, and keeps the best ones with max 2 per artist
export function rankCandidates({ seedArtist, seedTrack, candidates, limit = 24 }) {
  const seedKey = trackKey(seedArtist, seedTrack);
  const best = new Map();

  for (const c of candidates) {
    const key = trackKey(c.artist, c.name);
    if (key === seedKey) continue; // never suggest the song they started with

    const weight = SOURCE_WEIGHT[c.source] ?? 0.5;
    const score = weight * (0.7 * (c.matchScore ?? 0.5) + 0.3 * logNorm(c.playcount));
    if (!best.has(key) || best.get(key).score < score) best.set(key, { ...c, score });
  }

  const perArtist = new Map();
  const out = [];
  for (const r of [...best.values()].sort((a, b) => b.score - a.score)) {
    const a = norm(r.artist);
    if ((perArtist.get(a) || 0) >= 2) continue;
    perArtist.set(a, (perArtist.get(a) || 0) + 1);
    out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

// this shapes a ranked track into what the frontend expects
export const toResult = (r) => ({
  name: r.name,
  artist: r.artist,
  matchPercent: Math.round(Math.min(r.score, 1) * 100),
  reason: r.reason,
  artworkUrl: r.artworkUrl,
  previewUrl: r.previewUrl,
  durationMs: r.durationMs,
});