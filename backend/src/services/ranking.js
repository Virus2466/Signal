const norm = (s) => (s || '').toLowerCase().trim();
const trackKey = (artist, name) => `${norm(artist)}::${norm(name)}`;

/**
 * Composite ranking for candidate tracks pulled from multiple Last.fm signals:
 *  - direct track-similarity match score (collaborative-filtering based, most trustworthy)
 *  - shared-tag overlap with the seed (keeps genre/mood coherent)
 *  - artist-similarity strength (widens the pool without losing the vibe)
 *  - popularity, log-scaled and capped so it nudges rather than dominates
 *    (prevents every playlist collapsing into the same 50 global hits)
 *
 * Each source contributes a different, complementary signal — this is what
 * "as accurate as possible" means without access to Spotify's proprietary
 * audio-feature model: triangulate from real listening-behavior data instead
 * of a single API call.
 */
const SOURCE_WEIGHT = {
  direct_similar: 1.0, // track.getsimilar — strongest signal
  artist_similar_top: 0.72, // top track of a similar artist
  tag_match: 0.6, // top track of a shared tag/genre
};

export function rankCandidates({ seedArtist, seedTrack, seedTags = [], candidates, limit = 24 }) {
  const seedK = trackKey(seedArtist, seedTrack);
  const byKey = new Map();

  for (const c of candidates) {
    const key = trackKey(c.artist, c.name);
    if (key === seedK) continue; // never recommend the seed itself

    const tagOverlap = seedTags.length
      ? c.tags?.length
        ? intersection(seedTags, c.tags).length / seedTags.length
        : 0
      : 0;

    const popularity = logNorm(c.playcount || c.listeners || 0);
    const sourceWeight = SOURCE_WEIGHT[c.source] ?? 0.5;
    const matchScore = c.matchScore ?? 0.5; // artist-similar/tag sources don't have a per-track match score

    const score =
      sourceWeight * (0.55 * matchScore + 0.25 * tagOverlap + 0.2 * popularity);

    const existing = byKey.get(key);
    if (!existing || existing.score < score) {
      byKey.set(key, {
        name: c.name,
        artist: c.artist,
        score,
        reason: c.reason,
      });
    }
  }

  const ranked = [...byKey.values()].sort((a, b) => b.score - a.score);

  // Diversify: cap tracks per artist so one artist can't flood the playlist.
  const perArtistCount = new Map();
  const diversified = [];
  for (const r of ranked) {
    const a = norm(r.artist);
    const count = perArtistCount.get(a) || 0;
    if (count >= 2) continue;
    perArtistCount.set(a, count + 1);
    diversified.push(r);
    if (diversified.length >= limit) break;
  }

  return diversified;
}

function intersection(a, b) {
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
}

function logNorm(n) {
  if (!n || n <= 0) return 0;
  // log10 of playcount, clamped to a 0..1 range assuming ~10M is a very popular track
  return Math.min(Math.log10(n) / 7, 1);
}
