import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getPublicDirectory } from '@/lib/lookup';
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

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const ipHash = hashClientIp(getClientIp(req));
  const rate = checkSlidingWindowRateLimit(`api:directory:${ipHash}`, 60, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const state = req.nextUrl.searchParams.get('state') ?? 'all';
  try {
    const entries = await getPublicDirectory(state);

    return NextResponse.json(
      {
        state,
        count: entries.length,
        entries,
      },
      {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    );
  } catch (err) {
    console.error('[api/v1/directory] Error:', err);
    return NextResponse.json(
      { error: 'Unable to load directory' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
