import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { lookupIntelligence } from '@/lib/lookup';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';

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
  const rate = checkSlidingWindowRateLimit(`api:lookup:${ipHash}`, 60, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const q = req.nextUrl.searchParams.get('q') ?? '';
  if (!q.trim()) {
    return NextResponse.json(
      {
        error: 'Missing query parameter ?q=',
        found: false,
        query: '',
        profile: null,
        btcIntel: null,
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    const result = await lookupIntelligence(q);
    if (!result.valid) {
      return NextResponse.json(
        {
          error: 'Unrecognized query format. Enter an @handle, x.com URL, X User ID, BTC/SOL/EVM wallet, or BTC TXID.',
          ...result,
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(result, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'X-RateLimit-Remaining': String(rate.remaining),
      },
    });
  } catch (err) {
    console.error('[api/v1/lookup] Error:', err);
    return NextResponse.json(
      { error: 'Internal lookup error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
