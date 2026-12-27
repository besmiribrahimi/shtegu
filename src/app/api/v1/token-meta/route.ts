import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isValidTokenCa } from '@/lib/normalize';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';
import { fetchTokenLiveMeta } from '@/lib/token-meta';

export const runtime = 'nodejs';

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
  const rate = checkSlidingWindowRateLimit(`api:token-meta:${ipHash}`, 60, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const ca = (req.nextUrl.searchParams.get('ca') ?? '').trim();
  if (!ca || !isValidTokenCa(ca)) {
    return NextResponse.json(
      { error: 'Valid Solana or EVM token CA is required via ?ca=' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const meta = await fetchTokenLiveMeta(ca);
  return NextResponse.json(meta, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}
