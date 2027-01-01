import { and, count, eq, gte } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auditLogs, db } from '@/db';
import { writeAuditLog } from '@/lib/audit';
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminCookieOptions,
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

const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_IP_FAILURES = 10;
const MAX_GLOBAL_AUDIT_WRITES = 50;

export async function POST(req: NextRequest) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const ipHash = hashClientIp(getClientIp(req));
  const ipKey = ipHash.slice(0, 32);

  const rate = checkSlidingWindowRateLimit(`api:admin_login:${ipKey}`, MAX_IP_FAILURES, LOGIN_WINDOW_MS);
  if (!rate.allowed) {
    return rateLimitErrorResponse(rate.retryAfterSec);
  }

  let globalFailureCount = 0;
  try {
    const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS);
    const [ipFailures, globalFailures] = await Promise.all([
      db
        .select({ value: count() })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.action, 'MOD_LOGIN_FAILED'),
            eq(auditLogs.targetId, ipKey),
            gte(auditLogs.createdAt, windowStart)
          )
        ),
      db
        .select({ value: count() })
        .from(auditLogs)
        .where(and(eq(auditLogs.action, 'MOD_LOGIN_FAILED'), gte(auditLogs.createdAt, windowStart))),
    ]);

    globalFailureCount = Number(globalFailures[0]?.value ?? 0);
    if (Number(ipFailures[0]?.value ?? 0) >= MAX_IP_FAILURES) {
      return rateLimitErrorResponse(Math.ceil(LOGIN_WINDOW_MS / 1000));
    }
  } catch (err) {
    console.error('[api/admin/login] Rate-limit query failed:', err);
    return NextResponse.json(
      { error: 'Authentication temporarily unavailable. Please retry shortly.' },
      { status: 503 }
    );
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
    // Cap audit log writes globally so distributed probes cannot flood audit_logs
    // without locking out legitimate admins from valid IPs.
    if (globalFailureCount < MAX_GLOBAL_AUDIT_WRITES) {
      await writeAuditLog({
        actor: 'unauthenticated',
        action: 'MOD_LOGIN_FAILED',
        targetId: ipKey,
        details: {
          attemptedActor: parsed.data.actor,
          ipHashPrefix: ipHash.slice(0, 12),
        },
      }).catch(() => undefined);
    }

    return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
  }

  const sessionToken = createAdminSessionToken(parsed.data.actor);

  await writeAuditLog({
    actor: parsed.data.actor,
    action: 'MOD_LOGIN_SUCCESS',
    targetId: sessionToken.jti,
    details: { ipHashPrefix: ipHash.slice(0, 12) },
  }).catch(() => undefined);

  const res = NextResponse.json({ ok: true, actor: parsed.data.actor });
  res.cookies.set(ADMIN_COOKIE_NAME, sessionToken.token, getAdminCookieOptions(false));

  return res;
}
