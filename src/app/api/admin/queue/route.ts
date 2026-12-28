import { count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, reports, scammers } from '@/db';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_QUEUE_ITEMS = 200;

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

  const pendingPredicate = or(
    eq(scammers.status, 'pending'),
    sql`EXISTS (
      SELECT 1 FROM ${reports}
      WHERE ${reports.scammerId} = ${scammers.id}
        AND ${reports.status} = 'pending'
    )`
  );

  const activePredicate =
    validStatus === 'verified'
      ? eq(scammers.status, 'verified')
      : validStatus === 'rejected'
        ? eq(scammers.status, 'rejected')
        : pendingPredicate;

  const [
    pendingCountRows,
    verifiedCountRows,
    rejectedCountRows,
    pendingReportCountRows,
    selectedScammers,
  ] = await Promise.all([
    db.select({ value: count() }).from(scammers).where(pendingPredicate),
    db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'verified')),
    db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'rejected')),
    db.select({ value: count() }).from(reports).where(eq(reports.status, 'pending')),
    db
      .select()
      .from(scammers)
      .where(activePredicate)
      .orderBy(desc(scammers.updatedAt))
      .limit(MAX_QUEUE_ITEMS),
  ]);

  const scammerIds = selectedScammers.map((s) => s.id);
  const relatedReports =
    scammerIds.length > 0
      ? await db
          .select()
          .from(reports)
          .where(inArray(reports.scammerId, scammerIds))
          .orderBy(desc(reports.createdAt))
      : [];

  const reportsByScammer = new Map<string, typeof relatedReports>();
  for (const r of relatedReports) {
    const list = reportsByScammer.get(r.scammerId) ?? [];
    list.push(r);
    reportsByScammer.set(r.scammerId, list);
  }

  const items = selectedScammers.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    reports: (reportsByScammer.get(s.id) ?? []).map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  }));

  return NextResponse.json({
    actor: session.actor,
    status: validStatus,
    counts: {
      pending: Number(pendingCountRows[0]?.value ?? 0),
      verified: Number(verifiedCountRows[0]?.value ?? 0),
      rejected: Number(rejectedCountRows[0]?.value ?? 0),
      pendingReports: Number(pendingReportCountRows[0]?.value ?? 0),
    },
    items,
  });
}
