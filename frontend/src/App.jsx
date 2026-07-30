import React, { useState } from 'react';
import TopBar from './components/TopBar.jsx';
import Hero from './components/Hero.jsx';
import ResultsGrid from './components/ResultsGrid.jsx';
import PlayerBar from './components/PlayerBar.jsx';
import { PlayerProvider } from './context/PlayerContext.jsx';
import { search, getRecommendations, analyzeFile } from './api/client.js';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [seed, setSeed] = useState(null);
  const [features, setFeatures] = useState(null);
  const [tracks, setTracks] = useState(null);

  async function handleSearch(query) {
    setLoading(true);
    setError(null);
    setFeatures(null);
    try {
      // Resolve the query to a concrete track first, so recommendations
      // are seeded from real Last.fm data rather than a raw text guess.
      const results = await search(query);
      const bestTrack = results.tracks?.[0];
      const bestArtist = results.artists?.[0];

      let payload;
      if (bestTrack) {
        payload = await getRecommendations({ artist: bestTrack.artist, track: bestTrack.name });
      } else if (bestArtist) {
        payload = await getRecommendations({ artist: bestArtist.name });
      } else {
        // Fall through to treating the query itself as a genre/mood tag.
        payload = await getRecommendations({ tag: query });
      }

      setSeed(payload.seed);
      setTracks(payload.tracks);
    } catch (err) {
      setError(err.message);
      setTracks(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenre(tag) {
    setLoading(true);
    setError(null);
    setFeatures(null);
    try {
      const payload = await getRecommendations({ tag });
      setSeed(payload.seed);
      setTracks(payload.tracks);
    } catch (err) {
      setError(err.message);
      setTracks(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(file) {
    setLoading(true);
    setError(null);
    try {
      const payload = await analyzeFile(file);
      setSeed({ tag: payload.tags?.[0] });
      setFeatures(payload.features);
      setTracks(payload.tracks);
    } catch (err) {
      setError(err.message);
      setTracks(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PlayerProvider>
      <TopBar />
      <Hero onSearch={handleSearch} onGenre={handleGenre} onUpload={handleUpload} busy={loading} />
      <ResultsGrid seed={seed} features={features} tracks={tracks} loading={loading} error={error} />
      <PlayerBar />
    </PlayerProvider>
  );
}
