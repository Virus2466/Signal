import React, { useState } from 'react';
import Waveform from './Waveform.jsx';
import UploadPanel from './UploadPanel.jsx';
import './hero.css';

const GENRE_SHORTCUTS = ['dance', 'indie', 'jazz', 'ambient', 'rock', 'hip hop'];

export default function Hero({ onSearch, onGenre, onUpload, busy }) {
  const [mode, setMode] = useState('search');
  const [query, setQuery] = useState('');

  function submit(e) {
    e.preventDefault();
    const q = query.trim();
    if (q) onSearch(q);
  }

  return (
    <section className="hero">
      <div className="container">
        <p className="eyebrow hero__eyebrow">SEARCH, OR DROP A FILE TO ANALYZE</p>
        <h1 className="hero__headline">FIND YOUR NEXT TRACK.</h1>
        <p className="hero__sub">
          Give it a song, an artist, or a genre , Signal builds a playlist from real listening
          data. Or upload a file and it'll read the track itself.
        </p>

        <div className="hero__tabs" role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'search'}
            className={`hero__tab ${mode === 'search' ? 'hero__tab--active' : ''}`}
            onClick={() => setMode('search')}
          >
            Search
          </button>
          <button
            role="tab"
            aria-selected={mode === 'upload'}
            className={`hero__tab ${mode === 'upload' ? 'hero__tab--active' : ''}`}
            onClick={() => setMode('upload')}
          >
            Upload a file
          </button>
        </div>

        {mode === 'search' ? (
          <>
            <form className="console" onSubmit={submit}>
              <input
                className="console__input mono"
                type="text"
                placeholder="TRY “DAFT PUNK”, “WEIGHTLESS”, OR A GENRE LIKE “AMBIENT”"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search for a track, artist, or genre"
              />
              <button className="console__submit" type="submit" disabled={busy}>
                {busy ? 'SEARCHING…' : 'FIND TRACKS'}
              </button>
            </form>
            <div className="hero__shortcuts">
              <span className="eyebrow">OR JUMP TO A GENRE —</span>
              {GENRE_SHORTCUTS.map((g) => (
                <button key={g} className="hero__shortcut mono" onClick={() => onGenre(g)}>
                  {g}
                </button>
              ))}
            </div>
          </>
        ) : (
          <UploadPanel onUpload={onUpload} busy={busy} />
        )}

        <div className="hero__mediaWaveform">
          <Waveform active={busy} />
        </div>
      </div>
    </section>
  );
}
