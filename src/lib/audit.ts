import { db, auditLogs } from '@/db';

export async function writeAuditLog(params: {
  actor?: string;
  action: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}) {
  await db.insert(auditLogs).values({
    actor: params.actor || 'system',
    action: params.action,
    targetId: params.targetId ?? null,
    details: params.details ?? {},
  });
}
