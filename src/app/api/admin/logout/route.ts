import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { writeAuditLog } from '@/lib/audit';
import { ADMIN_COOKIE_NAME, getAdminSession, isAdminEnabled } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const session = await getAdminSession();
  if (session) {
    await writeAuditLog({
      actor: session.actor,
      action: 'MOD_LOGOUT',
    }).catch(() => undefined);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
