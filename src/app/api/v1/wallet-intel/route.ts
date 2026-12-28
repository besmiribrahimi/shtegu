import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';
import {
  fetchWalletIntel,
  isValidWalletAddressForChain,
  normalizeWalletChainParam,
} from '@/lib/wallet-intel';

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
  const rate = checkSlidingWindowRateLimit(`api:wallet-intel:${ipHash}`, 60, 60_000);
  if (!rate.allowed) {
    const res = rateLimitErrorResponse(rate.retryAfterSec);
    res.headers.set('Access-Control-Allow-Origin', '*');
    return res;
  }

  const address = (req.nextUrl.searchParams.get('address') ?? '').trim();
  const chainParam = req.nextUrl.searchParams.get('chain');
  const chain = normalizeWalletChainParam(chainParam, address);

  if (!address || !chain || !isValidWalletAddressForChain(chain, address)) {
    return NextResponse.json(
      { error: 'Valid wallet ?address= and ?chain= (SOL|BTC|BSC|ETH|BASE|ROBINHOOD) required.' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const intel = await fetchWalletIntel(address, chain);

  return NextResponse.json(intel, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}
