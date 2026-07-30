import React from 'react';
import './emptystate.css';

const COPY = {
  idle: {
    title: 'NOTHING QUEUED YET.',
    body: 'Search a track, artist, or genre above — or drop in a file to have it analyzed.',
  },
  loading: {
    title: 'READING THE SIGNAL…',
    body: 'Pulling similar tracks from real listening data.',
  },
  error: {
    title: 'THAT DIDN’T COME THROUGH.',
    body: null,
  },
};

export default function EmptyState({ variant = 'idle', message }) {
  const copy = COPY[variant];
  return (
    <section className="empty">
      <div className="container empty__inner">
        <p className="eyebrow">{variant === 'loading' ? 'WORKING' : variant === 'error' ? 'ERROR' : 'STANDBY'}</p>
        <h3 className="empty__title">{copy.title}</h3>
        <p className="empty__body">{message || copy.body}</p>
      </div>
    </section>
  );
}
