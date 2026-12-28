import { count, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, reports, scammers } from '@/db';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_REPORTS = 200;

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
    statusParam === 'approved' || statusParam === 'rejected' || statusParam === 'all'
      ? statusParam
      : 'pending';

  const baseQuery = db
    .select({
      report: reports,
      scammer: {
        id: scammers.id,
        xUserId: scammers.xUserId,
        currentHandle: scammers.currentHandle,
        handleHistory: scammers.handleHistory,
        tags: scammers.tags,
        trustState: scammers.trustState,
        severity: scammers.severity,
        status: scammers.status,
        totalEstimatedStolenUsd: scammers.totalEstimatedStolenUsd,
        linkedWallets: scammers.linkedWallets,
        ruggedTokens: scammers.ruggedTokens,
      },
    })
    .from(reports)
    .innerJoin(scammers, eq(reports.scammerId, scammers.id));

  const [
    pendingCountRows,
    approvedCountRows,
    rejectedCountRows,
    verifiedDossierRows,
    rows,
  ] = await Promise.all([
    db.select({ value: count() }).from(reports).where(eq(reports.status, 'pending')),
    db.select({ value: count() }).from(reports).where(eq(reports.status, 'approved')),
    db.select({ value: count() }).from(reports).where(eq(reports.status, 'rejected')),
    db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'verified')),
    validStatus === 'all'
      ? baseQuery.orderBy(desc(reports.createdAt)).limit(MAX_REPORTS)
      : baseQuery
          .where(eq(reports.status, validStatus))
          .orderBy(desc(reports.createdAt))
          .limit(MAX_REPORTS),
  ]);

  const pending = Number(pendingCountRows[0]?.value ?? 0);
  const approved = Number(approvedCountRows[0]?.value ?? 0);
  const rejected = Number(rejectedCountRows[0]?.value ?? 0);

  return NextResponse.json({
    actor: session.actor,
    status: validStatus,
    counts: {
      pending,
      approved,
      rejected,
      all: pending + approved + rejected,
      verifiedDossiers: Number(verifiedDossierRows[0]?.value ?? 0),
    },
    items: rows.map(({ report, scammer }) => ({
      id: report.id,
      scammerId: report.scammerId,
      submittedHandle: report.submittedHandle,
      reportedBy: report.reportedBy ?? null,
      scamType: report.scamType,
      description: report.description,
      archiveUrl: report.archiveUrl,
      txidOrCa: report.txidOrCa,
      proofImages: report.proofImages ?? [],
      submittedWallets: report.submittedWallets ?? [],
      submittedTokens: report.submittedTokens ?? [],
      status: report.status,
      createdAt: report.createdAt.toISOString(),
      dossier: {
        id: scammer.id,
        xUserId: scammer.xUserId,
        currentHandle: scammer.currentHandle,
        handleHistory: scammer.handleHistory ?? [],
        tags: scammer.tags ?? [],
        trustState: scammer.trustState,
        severity: scammer.severity,
        status: scammer.status,
        totalEstimatedStolenUsd: scammer.totalEstimatedStolenUsd,
        walletCount: (scammer.linkedWallets ?? []).length,
        tokenCount: (scammer.ruggedTokens ?? []).length,
      },
    })),
  });
}
