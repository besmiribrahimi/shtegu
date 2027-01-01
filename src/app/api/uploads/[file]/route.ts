import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isValidUploadFilename, readPublicProofImage } from '@/lib/images';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
} from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ file: string }> }
) {
  const ipHash = hashClientIp(getClientIp(req));
  const rate = checkSlidingWindowRateLimit(`api:uploads:${ipHash}`, 120, 60_000);
  if (!rate.allowed) {
    return rateLimitErrorResponse(rate.retryAfterSec);
  }

  const { file } = await context.params;
  if (!isValidUploadFilename(file)) {
    return NextResponse.json({ error: 'Invalid proof image filename.' }, { status: 400 });
  }

  const buffer = await readPublicProofImage(file);
  if (!buffer) {
    return NextResponse.json(
      { error: 'Image not found.' },
      {
        status: 404,
        headers: {
          'Cache-Control': 'public, max-age=30, s-maxage=30',
        },
      }
    );
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
