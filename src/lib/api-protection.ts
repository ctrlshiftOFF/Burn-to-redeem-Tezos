import { NextRequest } from 'next/server';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const rateLimitBuckets = new Map<string, RateLimitBucket>();
const responseCache = new Map<string, CacheEntry>();

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_LIMIT = 45;
const MAX_CACHE_ENTRIES = 500;

function nowMs(): number {
  return Date.now();
}

function firstForwardedIp(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(',')[0]?.trim();
  return first || null;
}

export function getClientIp(request: NextRequest): string {
  return (
    firstForwardedIp(request.headers.get('x-forwarded-for')) ??
    request.headers.get('x-real-ip') ??
    'unknown'
  );
}

export function checkRateLimit(
  request: NextRequest,
  bucketName: string,
  options?: { limit?: number; windowMs?: number },
): { allowed: boolean; retryAfterSec: number } {
  const limit = options?.limit ?? DEFAULT_LIMIT;
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const ip = getClientIp(request);
  const key = `${bucketName}:${ip}`;
  const now = nowMs();

  const existing = rateLimitBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  rateLimitBuckets.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

function evictExpiredCacheEntries(currentTime: number): void {
  responseCache.forEach((entry, key) => {
    if (currentTime >= entry.expiresAt) responseCache.delete(key);
  });
}

function enforceCacheLimit(): void {
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    let firstKey: string | null = null;
    responseCache.forEach((_, key) => {
      if (firstKey == null) firstKey = key;
    });
    if (firstKey == null) break;
    responseCache.delete(firstKey);
  }
}

export function getCachedJson<T>(key: string): T | null {
  const now = nowMs();
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (now >= entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedJson(key: string, value: unknown, ttlMs: number): void {
  const now = nowMs();
  evictExpiredCacheEntries(now);
  responseCache.set(key, { value, expiresAt: now + ttlMs });
  enforceCacheLimit();
}

export function cacheControlHeader(ttlSec: number): string {
  return `public, max-age=${ttlSec}, stale-while-revalidate=${ttlSec}`;
}
