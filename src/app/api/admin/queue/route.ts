import { desc } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, reports, scammers } from '@/db';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const statusParam = req.nextUrl.searchParams.get('status') ?? 'pending';
  const validStatus =
    statusParam === 'verified' || statusParam === 'rejected' ? statusParam : 'pending';

  const allScammers = await db.select().from(scammers).orderBy(desc(scammers.updatedAt));
  const allReports = await db.select().from(reports).orderBy(desc(reports.createdAt));

  const reportsByScammer = new Map<string, typeof allReports>();
  for (const r of allReports) {
    const list = reportsByScammer.get(r.scammerId) ?? [];
    list.push(r);
    reportsByScammer.set(r.scammerId, list);
  }

  const enriched = allScammers.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    reports: (reportsByScammer.get(s.id) ?? []).map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  }));

  const pendingItems = enriched.filter(
    (s) => s.status === 'pending' || s.reports.some((r) => r.status === 'pending')
  );
  const verifiedItems = enriched.filter((s) => s.status === 'verified');
  const rejectedItems = enriched.filter((s) => s.status === 'rejected');

  const items =
    validStatus === 'verified'
      ? verifiedItems
      : validStatus === 'rejected'
        ? rejectedItems
        : pendingItems;

  return NextResponse.json({
    actor: session.actor,
    status: validStatus,
    counts: {
      pending: pendingItems.length,
      verified: verifiedItems.length,
      rejected: rejectedItems.length,
    },
    items,
  });
}
