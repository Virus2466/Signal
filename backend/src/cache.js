import NodeCache from 'node-cache';

const ttl = Number(process.env.CACHE_TTL_SECONDS || 1800);

export const cache = new NodeCache({ stdTTL: ttl, checkperiod: 120 });

/**
 * Wraps an async function with a cache lookup keyed on `key`.
 * Avoids hammering Last.fm/iTunes for repeated searches, which
 * matters because both are free tiers with real rate limits.
 */
export async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const value = await fn();
  cache.set(key, value);
  return value;
}
