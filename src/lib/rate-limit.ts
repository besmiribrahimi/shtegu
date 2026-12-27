import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const globalForRateLimit = globalThis as unknown as {
  __rateBuckets?: Map<string, number[]>;
};

const rateBuckets = globalForRateLimit.__rateBuckets ?? new Map<string, number[]>();
if (process.env.NODE_ENV !== 'production') {
  globalForRateLimit.__rateBuckets = rateBuckets;
}

export function getClientIp(req: NextRequest | Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

/**
 * One-way salted SHA-256 IP fingerprint so raw client IPs are never persisted in DB.
 */
export function hashClientIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || 'shtegu-local-ip-salt';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export function checkSlidingWindowRateLimit(key: string, maxRequests: number, windowMs: number): {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, existing);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.push(now);
  rateBuckets.set(key, existing);

  // Periodic light pruning so idle keys never grow unbounded
  if (rateBuckets.size > 5000) {
    for (const [k, list] of rateBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.length),
    retryAfterSec: 0,
  };
}

export function rateLimitErrorResponse(retryAfterSec: number) {
  return NextResponse.json(
    { error: 'Rate limit exceeded. Please try again later.' },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
      },
    }
  );
}
