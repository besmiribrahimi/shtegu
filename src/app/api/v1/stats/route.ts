import { count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, auditLogs, reports, scammers } from '@/db';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    const [
      verifiedRows,
      pendingRows,
      rejectedRows,
      approvedReportRows,
      pendingReportRows,
      auditRows,
    ] = await Promise.all([
      db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'verified')),
      db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'pending')),
      db.select({ value: count() }).from(scammers).where(eq(scammers.status, 'rejected')),
      db.select({ value: count() }).from(reports).where(eq(reports.status, 'approved')),
      db.select({ value: count() }).from(reports).where(eq(reports.status, 'pending')),
      db.select({ value: count() }).from(auditLogs),
    ]);

    return NextResponse.json(
      {
        dossiers: {
          verified: Number(verifiedRows[0]?.value ?? 0),
          pending: Number(pendingRows[0]?.value ?? 0),
          rejected: Number(rejectedRows[0]?.value ?? 0),
        },
        reports: {
          approved: Number(approvedReportRows[0]?.value ?? 0),
          pending: Number(pendingReportRows[0]?.value ?? 0),
        },
        auditEvents: Number(auditRows[0]?.value ?? 0),
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error('[api/v1/stats] Error:', err);
    return NextResponse.json(
      { error: 'Unable to load stats' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
