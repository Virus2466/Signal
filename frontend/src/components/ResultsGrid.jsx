import React from 'react';
import TrackCard from './TrackCard.jsx';
import EmptyState from './EmptyState.jsx';
import './results.css';

export default function ResultsGrid({ seed, features, tracks, loading, error }) {
  if (loading) return <EmptyState variant="loading" />;
  if (error) return <EmptyState variant="error" message={error} />;
  if (!tracks || tracks.length === 0) return <EmptyState variant="idle" />;

  return (
    <section className="results">
      <div className="container">
        <div className="results__header">
          <h2 className="results__title">
            {tracks.length} TRACKS <span className="results__forWhat">— {describeSeed(seed)}</span>
          </h2>
          {features && (
            <div className="results__features mono">
              <span>{features.bpm} BPM</span>
              <span>ENERGY {Math.round(features.energy * 100)}%</span>
              <span>BRIGHTNESS {Math.round(features.brightness * 100)}%</span>
            </div>
          )}
        </div>

        <div className="results__grid">
          {tracks.map((t, i) => (
            <TrackCard key={`${t.artist}-${t.name}-${i}`} track={t} />
          ))}
        </div>
      </div>
    </section>
  );
}

function describeSeed(seed) {
  if (!seed) return '';
  if (seed.tag) return `GENRE “${seed.tag.toUpperCase()}”`;
  if (seed.track) return `LIKE “${seed.track.toUpperCase()}” — ${seed.artist?.toUpperCase()}`;
  if (seed.artist) return `LIKE “${seed.artist.toUpperCase()}”`;
  return '';
}
