import { and, eq, ne } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { db, auditLogs, reports, scammers } from '@/db';
import type { LinkedWallet, RuggedToken, ScamTag } from '@/lib/constants';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/rate-limit';
import { adminPatchScammerSchema, isValidUuid } from '@/lib/validation';

function mergeHandleHistory(lists: Array<string[] | undefined>): string[] {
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

function mergeTags(lists: Array<ScamTag[] | undefined>): ScamTag[] {
  return [...new Set(lists.flatMap((l) => l ?? []))];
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
    return NextResponse.json({ error: 'Invalid dossier ID.' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = adminPatchScammerSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Validation failed.', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;

  try {
    const outcome = await db.transaction(async (tx) => {
      const existingRows = await tx.select().from(scammers).where(eq(scammers.id, id)).limit(1);
      const current = existingRows[0];
      if (!current) {
        return { kind: 'not_found' as const };
      }

      const nextHandle = input.currentHandle ?? current.currentHandle;
      const nextHistory = mergeHandleHistory([
        input.handleHistory ?? current.handleHistory,
        [current.currentHandle, nextHandle],
      ]);
      const nextTags = (input.tags ?? current.tags) as ScamTag[];
      const nextWallets = input.linkedWallets ?? current.linkedWallets;
      const nextTokens = input.ruggedTokens ?? current.ruggedTokens;
      const nextRelatedLinks = input.relatedLinks ?? current.relatedLinks;
      const nextAssociates = input.associates ?? current.associates;
      const nextStolenUsd = input.totalEstimatedStolenUsd ?? current.totalEstimatedStolenUsd;
      const nextTrustState = input.trustState ?? current.trustState;
      const nextSeverity = input.severity ?? current.severity;
      const nextStatus = input.status ?? current.status;
      const nextXUserId = input.xUserId === undefined ? current.xUserId : input.xUserId;
      const nextLocation = input.location === undefined ? current.location : input.location;
      const nextUsernameChangesCount =
        input.usernameChangesCount === undefined
          ? current.usernameChangesCount
          : input.usernameChangesCount;

      if (nextXUserId) {
        const conflictRows = await tx
          .select()
          .from(scammers)
          .where(and(eq(scammers.xUserId, nextXUserId), ne(scammers.id, current.id)))
          .limit(1);

        const target = conflictRows[0];
        if (target) {
          const movedReports = await tx
            .update(reports)
            .set({
              scammerId: target.id,
              ...(input.reportAction === 'approve_all' || nextStatus === 'verified'
                ? { status: 'approved' }
                : input.reportAction === 'reject_all'
                  ? { status: 'rejected' }
                  : {}),
            })
            .where(eq(reports.scammerId, current.id))
            .returning({ id: reports.id });

          const mergedHistory = mergeHandleHistory([
            target.handleHistory,
            [target.currentHandle],
            nextHistory,
          ]);
          const mergedTags = mergeTags([target.tags as ScamTag[], nextTags]);
          const mergedWallets = mergeWallets([target.linkedWallets, nextWallets]);
          const mergedTokens = mergeTokens([target.ruggedTokens, nextTokens]);
          const mergedRelated = [...(target.relatedLinks ?? []), ...(nextRelatedLinks ?? [])].filter(
            (item, idx, arr) => arr.findIndex((x) => x.url.toLowerCase() === item.url.toLowerCase()) === idx
          );
          const mergedAssociates = [...(target.associates ?? []), ...(nextAssociates ?? [])].filter(
            (item, idx, arr) =>
              arr.findIndex((x) => x.handle.toLowerCase() === item.handle.toLowerCase()) === idx
          );

          const [updatedTarget] = await tx
            .update(scammers)
            .set({
              currentHandle: target.status === 'verified' ? target.currentHandle : nextHandle,
              handleHistory: mergedHistory,
              location: nextLocation ?? target.location,
              usernameChangesCount:
                nextUsernameChangesCount !== null || target.usernameChangesCount !== null
                  ? Math.max(target.usernameChangesCount ?? 0, nextUsernameChangesCount ?? 0)
                  : null,
              tags: mergedTags,
              linkedWallets: mergedWallets,
              ruggedTokens: mergedTokens,
              relatedLinks: mergedRelated,
              associates: mergedAssociates,
              totalEstimatedStolenUsd: Math.max(target.totalEstimatedStolenUsd, nextStolenUsd),
              trustState: input.trustState ?? target.trustState,
              severity: input.severity ?? target.severity,
              status: input.status ?? target.status,
              updatedAt: new Date(),
            })
            .where(eq(scammers.id, target.id))
            .returning();

          await tx.delete(scammers).where(eq(scammers.id, current.id));

          await tx.insert(auditLogs).values({
            actor: session.actor,
            action: 'SCAMMER_MERGED',
            targetId: target.id,
            details: {
              sourceScammerId: current.id,
              mergedIntoId: target.id,
              xUserId: nextXUserId,
              movedReportIds: movedReports.map((r) => r.id),
            },
          });

          return { kind: 'merged' as const, scammer: updatedTarget };
        }
      }

      const [updated] = await tx
        .update(scammers)
        .set({
          xUserId: nextXUserId,
          currentHandle: nextHandle,
          handleHistory: nextHistory,
          location: nextLocation,
          usernameChangesCount: nextUsernameChangesCount,
          tags: nextTags,
          linkedWallets: nextWallets,
          ruggedTokens: nextTokens,
          relatedLinks: nextRelatedLinks,
          associates: nextAssociates,
          totalEstimatedStolenUsd: nextStolenUsd,
          trustState: nextTrustState,
          severity: nextSeverity,
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(scammers.id, current.id))
        .returning();

      if (input.reportAction === 'approve_all') {
        await tx
          .update(reports)
          .set({ status: 'approved' })
          .where(eq(reports.scammerId, current.id));
      } else if (input.reportAction === 'reject_all') {
        await tx
          .update(reports)
          .set({ status: 'rejected' })
          .where(eq(reports.scammerId, current.id));
      } else if (input.status === 'verified') {
        await tx
          .update(reports)
          .set({ status: 'approved' })
          .where(and(eq(reports.scammerId, current.id), eq(reports.status, 'pending')));
      } else if (input.status === 'rejected') {
        await tx
          .update(reports)
          .set({ status: 'rejected' })
          .where(and(eq(reports.scammerId, current.id), eq(reports.status, 'pending')));
      }

      await tx.insert(auditLogs).values({
        actor: session.actor,
        action:
          input.status && input.status !== current.status
            ? `SCAMMER_${input.status.toUpperCase()}`
            : 'SCAMMER_UPDATED',
        targetId: current.id,
        details: {
          trustState: nextTrustState,
          previousStatus: current.status,
          nextStatus,
          xUserId: nextXUserId,
          walletCount: nextWallets.length,
          tokenCount: nextTokens.length,
        },
      });

      return { kind: 'updated' as const, scammer: updated };
    });

    if (outcome.kind === 'not_found') {
      return NextResponse.json({ error: 'Dossier not found.' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      merged: outcome.kind === 'merged',
      scammer: outcome.scammer,
    });
  } catch (err) {
    console.error('[api/admin/scammers/[id] PATCH] Error:', err);
    return NextResponse.json({ error: 'Failed to update dossier.' }, { status: 500 });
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
    return NextResponse.json({ error: 'Invalid dossier ID.' }, { status: 400 });
  }

  const deletedRows = await db.transaction(async (tx) => {
    const existing = await tx.select().from(scammers).where(eq(scammers.id, id)).limit(1);
    const target = existing[0];
    if (!target) return null;

    await tx.delete(scammers).where(eq(scammers.id, id));
    await tx.insert(auditLogs).values({
      actor: session.actor,
      action: 'SCAMMER_DELETED',
      targetId: id,
      details: {
        currentHandle: target.currentHandle,
        trustState: target.trustState,
      },
    });
    return target;
  });

  if (!deletedRows) {
    return NextResponse.json({ error: 'Dossier not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId: id });
}
