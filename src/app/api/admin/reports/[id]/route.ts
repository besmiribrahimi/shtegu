import { and, count, eq, ne } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auditLogs, db, reports, scammers } from '@/db';
import type { LinkedWallet, RuggedToken, ScamTag } from '@/lib/constants';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/rate-limit';
import { adminReviewReportSchema, isValidUuid } from '@/lib/validation';

function mergeHandles(lists: Array<string[] | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const h of list ?? []) {
      const clean = h.replace(/^@+/, '').toLowerCase().trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
  }
  return out;
}

function mergeWallets(lists: Array<LinkedWallet[] | undefined>): LinkedWallet[] {
  const map = new Map<string, LinkedWallet>();
  for (const list of lists) {
    for (const w of list ?? []) {
      const key = `${w.chain}:${w.address.toLowerCase()}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, w);
      } else {
        map.set(key, {
          ...existing,
          label: w.label || existing.label,
          estimatedStolenUsd: w.estimatedStolenUsd ?? existing.estimatedStolenUsd,
        });
      }
    }
  }
  return [...map.values()];
}

function mergeTokens(lists: Array<RuggedToken[] | undefined>): RuggedToken[] {
  const map = new Map<string, RuggedToken>();
  for (const list of lists) {
    for (const t of list ?? []) {
      const key = `${t.chain}:${t.ca.toLowerCase()}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, t);
      } else {
        map.set(key, { ...existing, ...t });
      }
    }
  }
  return [...map.values()];
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid report ID.' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = adminReviewReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Validation failed.', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;

  try {
    const outcome = await db.transaction(async (tx) => {
      const [report] = await tx.select().from(reports).where(eq(reports.id, id)).limit(1);
      if (!report) {
        return { kind: 'not_found' as const };
      }

      const [dossier] = await tx
        .select()
        .from(scammers)
        .where(eq(scammers.id, report.scammerId))
        .limit(1);
      if (!dossier) {
        return { kind: 'not_found' as const };
      }

      const nextReportStatus =
        input.action === 'approve'
          ? 'approved'
          : input.action === 'reject'
            ? 'rejected'
            : 'pending';

      const nextReportedBy =
        input.reportedBy === undefined ? report.reportedBy : input.reportedBy;

      await tx
        .update(reports)
        .set({ status: nextReportStatus, reportedBy: nextReportedBy })
        .where(eq(reports.id, report.id));

      let targetDossierId = dossier.id;
      let merged = false;

      if (input.action === 'approve') {
        const nextXUserId = input.xUserId === undefined ? dossier.xUserId : input.xUserId;
        const nextTrustState = input.trustState ?? dossier.trustState;
        const nextSeverity = input.severity ?? dossier.severity;
        const nextStatus = input.verifyDossier ? 'verified' : dossier.status;

        const nextWallets = input.mergeEvidence
          ? mergeWallets([dossier.linkedWallets, report.submittedWallets])
          : dossier.linkedWallets;
        const nextTokens = input.mergeEvidence
          ? mergeTokens([dossier.ruggedTokens, report.submittedTokens])
          : dossier.ruggedTokens;
        const nextTags = input.mergeEvidence
          ? ([...new Set([...(dossier.tags as ScamTag[]), report.scamType as ScamTag])] as ScamTag[])
          : (dossier.tags as ScamTag[]);
        const nextHistory = mergeHandles([
          dossier.handleHistory,
          [dossier.currentHandle, report.submittedHandle],
        ]);

        // Auto-merge if the moderator supplied an xUserId belonging to an existing dossier
        if (nextXUserId) {
          const [conflict] = await tx
            .select()
            .from(scammers)
            .where(and(eq(scammers.xUserId, nextXUserId), ne(scammers.id, dossier.id)))
            .limit(1);

          if (conflict) {
            await tx
              .update(reports)
              .set({ scammerId: conflict.id })
              .where(eq(reports.scammerId, dossier.id));

            const mergedHistory = mergeHandles([
              conflict.handleHistory,
              [conflict.currentHandle],
              nextHistory,
            ]);
            const mergedTags = [
              ...new Set([...(conflict.tags as ScamTag[]), ...nextTags]),
            ] as ScamTag[];
            const mergedWallets = mergeWallets([conflict.linkedWallets, nextWallets]);
            const mergedTokens = mergeTokens([conflict.ruggedTokens, nextTokens]);
            const mergedRelated = [...(conflict.relatedLinks ?? []), ...(dossier.relatedLinks ?? [])].filter(
              (item, idx, arr) =>
                arr.findIndex((x) => x.url.toLowerCase() === item.url.toLowerCase()) === idx
            );

            await tx
              .update(scammers)
              .set({
                currentHandle:
                  conflict.status === 'verified' ? conflict.currentHandle : dossier.currentHandle,
                handleHistory: mergedHistory,
                tags: mergedTags,
                linkedWallets: mergedWallets,
                ruggedTokens: mergedTokens,
                relatedLinks: mergedRelated,
                totalEstimatedStolenUsd: Math.max(
                  conflict.totalEstimatedStolenUsd,
                  dossier.totalEstimatedStolenUsd
                ),
                trustState: input.trustState ?? conflict.trustState,
                severity: input.severity ?? conflict.severity,
                status: input.verifyDossier ? 'verified' : conflict.status,
                updatedAt: new Date(),
              })
              .where(eq(scammers.id, conflict.id));

            await tx.delete(scammers).where(eq(scammers.id, dossier.id));

            targetDossierId = conflict.id;
            merged = true;

            await tx.insert(auditLogs).values({
              actor: session.actor,
              action: 'SCAMMER_MERGED',
              targetId: conflict.id,
              details: {
                viaReportId: report.id,
                sourceScammerId: dossier.id,
                mergedIntoId: conflict.id,
                xUserId: nextXUserId,
              },
            });
          }
        }

        if (!merged) {
          await tx
            .update(scammers)
            .set({
              xUserId: nextXUserId,
              handleHistory: nextHistory,
              tags: nextTags,
              linkedWallets: nextWallets,
              ruggedTokens: nextTokens,
              trustState: nextTrustState,
              severity: nextSeverity,
              status: nextStatus,
              updatedAt: new Date(),
            })
            .where(eq(scammers.id, dossier.id));
        }

        await tx.insert(auditLogs).values({
          actor: session.actor,
          action: 'REPORT_APPROVED',
          targetId: report.id,
          details: {
            scammerId: targetDossierId,
            submittedHandle: report.submittedHandle,
            verifiedDossier: Boolean(input.verifyDossier),
            trustState: nextTrustState,
            mergedEvidence: input.mergeEvidence,
          },
        });
      } else if (input.action === 'reject') {
        let rejectedDossier = false;
        if (input.rejectPendingDossier && dossier.status === 'pending') {
          const remainingActive = await tx
            .select({ value: count() })
            .from(reports)
            .where(and(eq(reports.scammerId, dossier.id), ne(reports.status, 'rejected')));

          if (Number(remainingActive[0]?.value ?? 0) === 0) {
            await tx
              .update(scammers)
              .set({ status: 'rejected', updatedAt: new Date() })
              .where(eq(scammers.id, dossier.id));
            rejectedDossier = true;
          }
        }

        await tx.insert(auditLogs).values({
          actor: session.actor,
          action: 'REPORT_REJECTED',
          targetId: report.id,
          details: {
            scammerId: dossier.id,
            submittedHandle: report.submittedHandle,
            rejectedDossier,
          },
        });
      } else {
        await tx.insert(auditLogs).values({
          actor: session.actor,
          action: 'REPORT_REOPENED',
          targetId: report.id,
          details: {
            scammerId: dossier.id,
            submittedHandle: report.submittedHandle,
          },
        });
      }

      return {
        kind: 'ok' as const,
        reportId: report.id,
        scammerId: targetDossierId,
        status: nextReportStatus,
        merged,
      };
    });

    if (outcome.kind === 'not_found') {
      return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      reportId: outcome.reportId,
      scammerId: outcome.scammerId,
      status: outcome.status,
      merged: outcome.merged,
    });
  } catch (err) {
    console.error('[api/admin/reports/[id] PATCH] Error:', err);
    return NextResponse.json({ error: 'Failed to review report.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminEnabled()) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid report ID.' }, { status: 400 });
  }

  const deleted = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!existing) return null;

    await tx.delete(reports).where(eq(reports.id, id));
    await tx.insert(auditLogs).values({
      actor: session.actor,
      action: 'REPORT_DELETED',
      targetId: id,
      details: {
        scammerId: existing.scammerId,
        submittedHandle: existing.submittedHandle,
        previousStatus: existing.status,
      },
    });
    return existing;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId: id });
}
