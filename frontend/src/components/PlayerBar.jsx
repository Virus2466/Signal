import React from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import './playerbar.css';

export default function PlayerBar() {
  const { current, isPlaying, progress, play, pause } = usePlayer();
  if (!current) return null;

  return (
    <div className="playerbar">
      <div className="playerbar__progress" style={{ transform: `scaleX(${progress})` }} />
      <div className="container playerbar__inner">
        <div className="playerbar__art">
          {current.artworkUrl && <img src={current.artworkUrl} alt="" />}
        </div>
        <div className="playerbar__info">
          <p className="playerbar__name">{current.name}</p>
          <p className="playerbar__artist">{current.artist}</p>
        </div>
        <button className="playerbar__toggle mono" onClick={() => (isPlaying ? pause() : play(current))}>
          {isPlaying ? 'PAUSE' : 'PLAY'}
        </button>
      </div>
    </div>
  );
}
