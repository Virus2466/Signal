import React, { useMemo } from 'react';
import './waveform.css';

/**
 * The page's signature element: a hairline bar readout evoking a VU meter /
 * oscilloscope. Idles with a slow ambient breathing pattern; switches to a
 * faster, denser pattern while a search/analysis is in flight.
 */
export default function Waveform({ active = false, bars = 48 }) {
  const heights = useMemo(
    () => Array.from({ length: bars }, () => 0.15 + Math.random() * 0.85),
    [bars]
  );

  return (
    <div className={`waveform ${active ? 'waveform--active' : ''}`} aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="waveform__bar"
          style={{
            '--h': h,
            animationDelay: `${(i % 12) * 0.06}s`,
          }}
        />
      ))}
    </div>
  );
}
