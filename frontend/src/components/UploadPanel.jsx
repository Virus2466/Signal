import React, { useRef, useState } from 'react';
import './uploadpanel.css';

export default function UploadPanel({ onUpload, busy }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState(null);

  function handleFiles(files) {
    const file = files?.[0];
    if (!file) return;
    setFileName(file.name);
    onUpload(file);
  }

  return (
    <div
      className={`dropzone ${dragOver ? 'dropzone--over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => handleFiles(e.target.files)}
      />
      <p className="mono dropzone__label">
        {busy ? 'ANALYZING TRACK…' : fileName ? fileName.toUpperCase() : 'DROP AN AUDIO FILE, OR CLICK TO BROWSE'}
      </p>
      <p className="dropzone__hint">MP3, WAV, M4A — up to 30MB. Only the first minute is analyzed.</p>
    </div>
  );
}
