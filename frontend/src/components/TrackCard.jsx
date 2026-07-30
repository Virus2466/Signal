import React from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import './trackcard.css';

export default function TrackCard({ track }) {
  const { current, isPlaying, play } = usePlayer();
  const isThis = current?.previewUrl === track.previewUrl && track.previewUrl;
  const canPlay = Boolean(track.previewUrl);

  return (
    <article className="card">
      <div className="card__art">
        {track.artworkUrl ? (
          <img src={track.artworkUrl} alt="" loading="lazy" />
        ) : (
          <div className="card__artFallback mono">NO ART</div>
        )}
        <button
          className="card__play"
          onClick={() => play(track)}
          disabled={!canPlay}
          aria-label={canPlay ? (isThis && isPlaying ? 'Pause preview' : 'Play preview') : 'No preview available'}
          title={canPlay ? undefined : 'No preview available'}
        >
          {isThis && isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>

      <div className="card__body">
        <p className="card__name">{track.name}</p>
        <p className="card__artist">{track.artist}</p>
        <div className="card__meta mono">
          <span className="card__match">{track.matchPercent}% MATCH</span>
          {track.reason && <span className="card__reason">{track.reason}</span>}
        </div>
      </div>
    </article>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor">
      <path d="M0 0L12 7L0 14V0Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor">
      <rect x="0" y="0" width="4" height="14" />
      <rect x="8" y="0" width="4" height="14" />
    </svg>
  );
}
