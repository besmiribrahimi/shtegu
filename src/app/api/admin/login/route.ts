import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { writeAuditLog } from '@/lib/audit';
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  isAdminEnabled,
  verifyAdminSecret,
} from '@/lib/auth';
import {
  checkSlidingWindowRateLimit,
  getClientIp,
  hashClientIp,
  rateLimitErrorResponse,
  verifySameOrigin,
} from '@/lib/rate-limit';
import { adminLoginSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const ipHash = hashClientIp(getClientIp(req));
  const rate = checkSlidingWindowRateLimit(`api:admin_login:${ipHash}`, 10, 15 * 60_000);
  if (!rate.allowed) {
    return rateLimitErrorResponse(rate.retryAfterSec);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid login input.' },
      { status: 400 }
    );
  }

  if (!verifyAdminSecret(parsed.data.secret)) {
    await writeAuditLog({
      actor: parsed.data.actor,
      action: 'MOD_LOGIN_FAILED',
      details: { ipHash: ipHash.slice(0, 12) },
    }).catch(() => undefined);

    return NextResponse.json({ error: 'Invalid access secret.' }, { status: 401 });
  }

  const token = createAdminSessionToken(parsed.data.actor);

  await writeAuditLog({
    actor: parsed.data.actor,
    action: 'MOD_LOGIN_SUCCESS',
    details: { ipHash: ipHash.slice(0, 12) },
  }).catch(() => undefined);

  const isHttps =
    req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https' ||
    req.nextUrl.protocol === 'https:';

  const res = NextResponse.json({ ok: true, actor: parsed.data.actor });
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return res;
}
