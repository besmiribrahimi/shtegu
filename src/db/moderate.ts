import 'dotenv/config';
import { and, desc, eq, ne, or, sql } from 'drizzle-orm';
import { db, pool, auditLogs, reports, scammers } from './index';
import {
  SEVERITIES,
  TRUST_STATES,
  type LinkedWallet,
  type RuggedToken,
  type ScamTag,
  type Severity,
  type TrustState,
} from '@/lib/constants';
import { isValidUuid } from '@/lib/validation';

function getFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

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
      map.set(`${w.chain}:${w.address.toLowerCase()}`, w);
    }
  }
  return [...map.values()];
}

function mergeTokens(lists: Array<RuggedToken[] | undefined>): RuggedToken[] {
  const map = new Map<string, RuggedToken>();
  for (const list of lists) {
    for (const t of list ?? []) {
      map.set(`${t.chain}:${t.ca.toLowerCase()}`, t);
    }
  }
  return [...map.values()];
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] ?? 'list';
  const actor = getFlag(args, '--actor') || 'cli-operator';

  if (cmd === 'list') {
    const statusArg = args[1] === 'verified' || args[1] === 'rejected' ? args[1] : 'pending';
    const predicate =
      statusArg === 'pending'
        ? or(
            eq(scammers.status, 'pending'),
            sql`EXISTS (
              SELECT 1 FROM ${reports}
              WHERE ${reports.scammerId} = ${scammers.id}
                AND ${reports.status} = 'pending'
            )`
          )
        : eq(scammers.status, statusArg);
    const rows = await db
      .select()
      .from(scammers)
      .where(predicate)
      .orderBy(desc(scammers.updatedAt))
      .limit(200);

    console.log(`\n[${statusArg.toUpperCase()}] (${rows.length} dossiers)`);
    for (const row of rows) {
      const reps = await db.select().from(reports).where(eq(reports.scammerId, row.id));
      console.log(
        `- ${row.id} | @${row.currentHandle} | state=${row.trustState} | xUserId=${row.xUserId ?? 'unset'} | stolen=$${row.totalEstimatedStolenUsd} | tokens=${(row.ruggedTokens ?? []).length} | reports=${reps.length}`
      );
      for (const r of reps) {
        console.log(`    report=${r.id} [${r.status}] ${r.scamType}: ${r.description.slice(0, 90)}`);
      }
    }
    return;
  }

  if (cmd === 'audit') {
    const limit = Math.min(Math.max(Number(args[1] ?? 40), 1), 200);
    const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
    for (const log of logs) {
      console.log(
        `${log.createdAt.toISOString()} | ${log.action} | actor=${log.actor} | target=${log.targetId ?? '-'} | ${JSON.stringify(log.details)}`
      );
    }
    return;
  }

  if (cmd === 'verify') {
    const id = args[1];
    if (!id || !isValidUuid(id)) {
      throw new Error(
        'Usage: npm run mod -- verify <scammerUuid> --xid <xUserId> [--state green|yellow|black] [--severity critical|high|medium] [--actor <tag>]'
      );
    }
    const xUserId = getFlag(args, '--xid') ?? null;
    if (xUserId && !/^\d{4,22}$/.test(xUserId)) {
      throw new Error('xUserId must be 4-22 digits.');
    }
    const rawState = getFlag(args, '--state');
    if (rawState && !TRUST_STATES.includes(rawState as TrustState)) {
      throw new Error(`Invalid --state "${rawState}". Allowed: ${TRUST_STATES.join(', ')}`);
    }
    const stateArg = rawState as TrustState | undefined;

    const rawSeverity = getFlag(args, '--severity');
    if (rawSeverity && !SEVERITIES.includes(rawSeverity as Severity)) {
      throw new Error(`Invalid --severity "${rawSeverity}". Allowed: ${SEVERITIES.join(', ')}`);
    }
    const severityArg = rawSeverity as Severity | undefined;

    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(scammers).where(eq(scammers.id, id)).limit(1);
      if (!current) throw new Error(`Dossier not found: ${id}`);

      if (xUserId) {
        const [conflict] = await tx
          .select()
          .from(scammers)
          .where(and(eq(scammers.xUserId, xUserId), ne(scammers.id, current.id)))
          .limit(1);

        if (conflict) {
          const moved = await tx
            .update(reports)
            .set({ scammerId: conflict.id, status: 'approved' })
            .where(eq(reports.scammerId, current.id))
            .returning({ id: reports.id });

          const mergedHandles = mergeHandles([
            conflict.handleHistory,
            [conflict.currentHandle],
            current.handleHistory,
            [current.currentHandle],
          ]);
          const mergedTags = [
            ...new Set([...(conflict.tags as ScamTag[]), ...(current.tags as ScamTag[])]),
          ];
          const mergedWallets = mergeWallets([conflict.linkedWallets, current.linkedWallets]);
          const mergedTokens = mergeTokens([conflict.ruggedTokens, current.ruggedTokens]);

          await tx
            .update(scammers)
            .set({
              currentHandle:
                conflict.status === 'verified' ? conflict.currentHandle : current.currentHandle,
              handleHistory: mergedHandles,
              tags: mergedTags,
              linkedWallets: mergedWallets,
              ruggedTokens: mergedTokens,
              totalEstimatedStolenUsd: Math.max(
                conflict.totalEstimatedStolenUsd,
                current.totalEstimatedStolenUsd
              ),
              trustState: stateArg ?? conflict.trustState,
              severity: severityArg ?? conflict.severity,
              status: 'verified',
              updatedAt: new Date(),
            })
            .where(eq(scammers.id, conflict.id));

          await tx.delete(scammers).where(eq(scammers.id, current.id));
          await tx.insert(auditLogs).values({
            actor,
            action: 'SCAMMER_MERGED',
            targetId: conflict.id,
            details: { sourceId: current.id, xUserId, movedReports: moved.map((m) => m.id) },
          });
          console.log(`Merged ${current.id} into existing dossier ${conflict.id} (xUserId=${xUserId}).`);
          return;
        }
      }

      await tx
        .update(scammers)
        .set({
          xUserId: xUserId ?? current.xUserId,
          trustState: stateArg ?? current.trustState,
          severity: severityArg ?? current.severity,
          status: 'verified',
          updatedAt: new Date(),
        })
        .where(eq(scammers.id, current.id));

      await tx
        .update(reports)
        .set({ status: 'approved' })
        .where(and(eq(reports.scammerId, current.id), eq(reports.status, 'pending')));

      await tx.insert(auditLogs).values({
        actor,
        action: 'SCAMMER_VERIFIED',
        targetId: current.id,
        details: {
          trustState: stateArg ?? current.trustState,
          xUserId: xUserId ?? current.xUserId,
          currentHandle: current.currentHandle,
        },
      });
      console.log(`Verified dossier ${current.id} (@${current.currentHandle}, state=${stateArg ?? current.trustState}).`);
    });
    return;
  }

  if (cmd === 'reject') {
    const id = args[1];
    if (!id || !isValidUuid(id)) {
      throw new Error('Usage: npm run mod -- reject <scammerUuid> [--actor <tag>]');
    }
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(scammers).where(eq(scammers.id, id)).limit(1);
      if (!current) throw new Error(`Dossier not found: ${id}`);
      await tx.update(scammers).set({ status: 'rejected', updatedAt: new Date() }).where(eq(scammers.id, id));
      await tx.update(reports).set({ status: 'rejected' }).where(eq(reports.scammerId, id));
      await tx.insert(auditLogs).values({
        actor,
        action: 'SCAMMER_REJECTED',
        targetId: id,
        details: { currentHandle: current.currentHandle },
      });
    });
    console.log(`Rejected dossier ${id}.`);
    return;
  }

  if (cmd === 'delete') {
    const id = args[1];
    if (!id || !isValidUuid(id)) {
      throw new Error('Usage: npm run mod -- delete <scammerUuid> [--actor <tag>]');
    }
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(scammers).where(eq(scammers.id, id)).limit(1);
      if (!current) throw new Error(`Dossier not found: ${id}`);
      await tx.delete(scammers).where(eq(scammers.id, id));
      await tx.insert(auditLogs).values({
        actor,
        action: 'SCAMMER_DELETED',
        targetId: id,
        details: { currentHandle: current.currentHandle },
      });
    });
    console.log(`Deleted dossier ${id}.`);
    return;
  }

  throw new Error('Unknown command. Use: list [pending|verified|rejected] | verify | reject | delete | audit');
}

main()
  .catch((err) => {
    console.error('[mod] Error:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
