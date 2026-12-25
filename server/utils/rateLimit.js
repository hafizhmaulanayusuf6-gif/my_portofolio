import { getRequestHeader } from 'h3';

// shortcut: in-memory window resets per serverless cold start; upgrade to Redis/KV if sustained distributed attacks occur
const buckets = new Map();
const MAX_KEYS = 2000;

function pruneExpired(now) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, entry] of buckets.entries()) {
    if (entry.expiresAt <= now) buckets.delete(key);
  }
}

export function getClientIp(event) {
  const forwarded = getRequestHeader(event, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = getRequestHeader(event, 'x-real-ip');
  if (realIp) return realIp.trim();
  return event.node?.req?.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(key, { maxAttempts = 8, windowMs = 15 * 60 * 1000, now = Date.now() } = {}) {
  const entry = buckets.get(key);
  if (!entry || entry.expiresAt <= now) {
    if (entry) buckets.delete(key);
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }

  if (entry.count >= maxAttempts) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.expiresAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - entry.count),
    retryAfterSeconds: 0,
  };
}

export function recordFailedAttempt(key, { windowMs = 15 * 60 * 1000, now = Date.now() } = {}) {
  pruneExpired(now);
  const existing = buckets.get(key);
  if (!existing || existing.expiresAt <= now) {
    buckets.set(key, { count: 1, expiresAt: now + windowMs });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

export function clearRateLimit(key) {
  buckets.delete(key);
}
