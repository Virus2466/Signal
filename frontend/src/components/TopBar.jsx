import React from 'react';
import './topbar.css';

export default function TopBar() {
  return (
    <header className="topbar">
      <div className="container topbar__inner">
        <div className="topbar__mark">
          <span className="topbar__dot" />
          SIGNAL
        </div>
        <nav className="eyebrow topbar__nav">RECOMMENDATION ENGINE</nav>
      </div>
    </header>
  );
}
