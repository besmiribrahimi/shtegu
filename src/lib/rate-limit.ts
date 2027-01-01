import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const globalForRateLimit = globalThis as unknown as {
  __rateBuckets?: Map<string, number[]>;
  __ephemeralIpSalt?: string;
  __warnedMissingIpSalt?: boolean;
};

const rateBuckets = globalForRateLimit.__rateBuckets ?? new Map<string, number[]>();
globalForRateLimit.__rateBuckets = rateBuckets;

const PLAUSIBLE_IP_RE = /^[0-9a-fA-F:.]{3,64}$/;

function extractValidIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !PLAUSIBLE_IP_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Resolves the client IP using only headers verified by the active hosting platform.
 * On Vercel (not behind Cloudflare), ignores client-spoofable CF-Connecting-IP headers
 * unless TRUST_CF_HEADER=true is explicitly enabled.
 */
export function getClientIp(req: NextRequest | Request): string {
  const trustCf = process.env.TRUST_CF_HEADER?.trim().toLowerCase() === 'true';
  const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';

  if (trustCf) {
    const cfIp = extractValidIp(req.headers.get('cf-connecting-ip'));
    if (cfIp) return cfIp;
  }

  if (isVercel) {
    const vercelFwd = req.headers.get('x-vercel-forwarded-for');
    if (vercelFwd) {
      const parts = vercelFwd.split(',').map((s) => s.trim()).filter(Boolean);
      const candidate = extractValidIp(parts[parts.length - 1]);
      if (candidate) return candidate;
    }

    const realIp = extractValidIp(req.headers.get('x-real-ip'));
    if (realIp) return realIp;
  } else {
    const realIp = extractValidIp(req.headers.get('x-real-ip'));
    if (realIp) return realIp;

    const vercelFwd = req.headers.get('x-vercel-forwarded-for');
    if (vercelFwd) {
      const parts = vercelFwd.split(',').map((s) => s.trim()).filter(Boolean);
      const candidate = extractValidIp(parts[parts.length - 1]);
      if (candidate) return candidate;
    }
  }

  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const parts = fwd.split(',').map((s) => s.trim()).filter(Boolean);
    const last = extractValidIp(parts[parts.length - 1]);
    if (last) return last;
  }

  return '127.0.0.1';
}

function getIpHashSalt(): string {
  const configured = process.env.IP_HASH_SALT?.trim();
  if (configured && configured.length >= 16 && !configured.startsWith('replace_with_')) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    if (!globalForRateLimit.__warnedMissingIpSalt) {
      globalForRateLimit.__warnedMissingIpSalt = true;
      console.warn('[security] IP_HASH_SALT is not configured; using ephemeral per-process fallback salt.');
    }
    if (!globalForRateLimit.__ephemeralIpSalt) {
      globalForRateLimit.__ephemeralIpSalt = crypto.randomBytes(32).toString('hex');
    }
    return globalForRateLimit.__ephemeralIpSalt;
  }

  return 'shtegu-local-ip-salt';
}

/**
 * One-way keyed HMAC-SHA256 IP fingerprint so raw client IPs are never persisted in DB.
 */
export function hashClientIp(ip: string): string {
  const salt = getIpHashSalt();
  return crypto.createHmac('sha256', salt).update(ip).digest('hex');
}

/**
 * Defense-in-depth CSRF check: blocks cross-site browser requests on state-changing routes.
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const fetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (fetchSite === 'cross-site') {
    return false;
  }

  const expectedHost = (
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host')?.trim() ||
    req.nextUrl.host
  ).toLowerCase();

  if (!expectedHost) return false;

  const origin = req.headers.get('origin')?.trim();
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get('referer')?.trim();
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return true;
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
