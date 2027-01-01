import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { TOKEN_CHAINS, type TokenChain } from '@/lib/constants';
import { isValidTokenCa } from '@/lib/normalize';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';
import { fetchTokenIntel } from '@/lib/token-intel';

export const runtime = 'nodejs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function parseTokenChain(raw: string | null, ca: string): TokenChain {
  const upper = (raw ?? '').trim().toUpperCase();
  if (TOKEN_CHAINS.includes(upper as TokenChain)) {
    return upper as TokenChain;
  }
  return ca.startsWith('0x') ? 'ETH' : 'SOL';
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const ipHash = hashClientIp(getClientIp(req));
  const rate = checkSlidingWindowRateLimit(`api:token-intel:${ipHash}`, 25, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const ca = (req.nextUrl.searchParams.get('ca') ?? '').trim();
  if (!ca || !isValidTokenCa(ca)) {
    return NextResponse.json(
      { error: 'Valid Solana or EVM token CA required via ?ca=' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const chain = parseTokenChain(req.nextUrl.searchParams.get('chain'), ca);
  const intel = await fetchTokenIntel(ca, chain);

  return NextResponse.json(intel, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}
