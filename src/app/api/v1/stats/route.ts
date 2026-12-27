import { and, count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, reports, scammers } from '@/db';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

interface PublicStatsPayload {
  dossiers: {
    verified: number;
    black: number;
    yellow: number;
    green: number;
  };
  reports: { approved: number };
}

const STATS_CACHE_TTL_MS = 30_000;
let cachedStats: { expiresAt: number; data: PublicStatsPayload } | null = null;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const ipHash = hashClientIp(getClientIp(req));
  const rate = checkSlidingWindowRateLimit(`api:stats:${ipHash}`, 60, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const now = Date.now();
  if (cachedStats && cachedStats.expiresAt > now) {
    return NextResponse.json(cachedStats.data, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  }

  try {
    const [verifiedRows, blackRows, yellowRows, greenRows, approvedReportRows] =
      await Promise.all([
        db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'verified')),
        db
          .select({ value: count() })
          .from(scammers)
          .where(and(eq(scammers.status, 'verified'), eq(scammers.trustState, 'black'))),
        db
          .select({ value: count() })
          .from(scammers)
          .where(and(eq(scammers.status, 'verified'), eq(scammers.trustState, 'yellow'))),
        db
          .select({ value: count() })
          .from(scammers)
          .where(and(eq(scammers.status, 'verified'), eq(scammers.trustState, 'green'))),
        db.select({ value: count() }).from(reports).where(eq(reports.status, 'approved')),
      ]);

    const data: PublicStatsPayload = {
      dossiers: {
        verified: Number(verifiedRows[0]?.value ?? 0),
        black: Number(blackRows[0]?.value ?? 0),
        yellow: Number(yellowRows[0]?.value ?? 0),
        green: Number(greenRows[0]?.value ?? 0),
      },
      reports: {
        approved: Number(approvedReportRows[0]?.value ?? 0),
      },
    };

    cachedStats = { data, expiresAt: now + STATS_CACHE_TTL_MS };

    return NextResponse.json(data, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch (err) {
    console.error('[api/v1/stats] Error:', err);
    return NextResponse.json(
      { error: 'Unable to load stats' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
