const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080';

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function search(query) {
  const url = new URL('/api/search', API_BASE);
  url.searchParams.set('q', query);
  const res = await fetch(url);
  return handle(res);
}

export async function getRecommendations({ artist, track, tag }) {
  const url = new URL('/api/recommendations', API_BASE);
  if (artist) url.searchParams.set('artist', artist);
  if (track) url.searchParams.set('track', track);
  if (tag) url.searchParams.set('tag', tag);
  const res = await fetch(url);
  return handle(res);
}

export async function analyzeFile(file) {
  const url = new URL('/api/analyze', API_BASE);
  const form = new FormData();
  form.append('audio', file);
  const res = await fetch(url, { method: 'POST', body: form });
  return handle(res);
}
