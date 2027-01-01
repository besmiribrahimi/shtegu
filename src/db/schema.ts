import { sql } from 'drizzle-orm';
import {
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AssociateAccount, LinkedWallet, RelatedLink, RuggedToken, ScamTag } from '@/lib/constants';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const trustStateEnum = pgEnum('trust_state', ['green', 'yellow', 'black']);
export const scammerSeverityEnum = pgEnum('scammer_severity', ['critical', 'high', 'medium']);
export const scammerStatusEnum = pgEnum('scammer_status', ['pending', 'verified', 'rejected']);
export const reportStatusEnum = pgEnum('report_status', ['pending', 'approved', 'rejected']);

export const scammers = pgTable(
  'scammers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    xUserId: text('x_user_id'),
    currentHandle: text('current_handle').notNull(),
    handleHistory: jsonb('handle_history').$type<string[]>().notNull().default([]),
    location: text('location'),
    usernameChangesCount: integer('username_changes_count'),
    tags: jsonb('tags').$type<ScamTag[]>().notNull().default([]),
    linkedWallets: jsonb('linked_wallets').$type<LinkedWallet[]>().notNull().default([]),
    ruggedTokens: jsonb('rugged_tokens').$type<RuggedToken[]>().notNull().default([]),
    relatedLinks: jsonb('related_links').$type<RelatedLink[]>().notNull().default([]),
    associates: jsonb('associates').$type<AssociateAccount[]>().notNull().default([]),
    totalEstimatedStolenUsd: integer('total_estimated_stolen_usd').notNull().default(0),
    trustState: trustStateEnum('trust_state').notNull().default('yellow'),
    severity: scammerSeverityEnum('severity').notNull().default('high'),
    status: scammerStatusEnum('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('idx_scammers_x_user_id').on(table.xUserId),
    index('idx_scammers_current_handle').on(table.currentHandle),
    index('idx_scammers_status').on(table.status),
    index('idx_scammers_trust_state').on(table.trustState),
    index('idx_scammers_directory_sort').on(
      table.status,
      table.trustState,
      table.totalEstimatedStolenUsd
    ),
    index('idx_scammers_handle_history_gin').using('gin', table.handleHistory),
    index('idx_scammers_linked_wallets_gin').using('gin', table.linkedWallets),
    index('idx_scammers_rugged_tokens_gin').using('gin', table.ruggedTokens),
    index('idx_scammers_associates_gin').using('gin', table.associates),
  ]
);

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scammerId: uuid('scammer_id')
      .notNull()
      .references(() => scammers.id, { onDelete: 'cascade' }),
    submittedHandle: text('submitted_handle').notNull(),
    reportedBy: text('reported_by'),
    scamType: text('scam_type').notNull(),
    description: text('description').notNull(),
    archiveUrl: text('archive_url'),
    txidOrCa: text('txid_or_ca'),
    proofImages: jsonb('proof_images').$type<string[]>().notNull().default([]),
    submittedWallets: jsonb('submitted_wallets').$type<LinkedWallet[]>().notNull().default([]),
    submittedTokens: jsonb('submitted_tokens').$type<RuggedToken[]>().notNull().default([]),
    reporterIpHash: text('reporter_ip_hash').notNull(),
    status: reportStatusEnum('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_reports_scammer_id').on(table.scammerId),
    index('idx_reports_status_ip').on(table.status, table.reporterIpHash, table.createdAt),
    index('idx_reports_txid_lower').on(sql`lower(${table.txidOrCa})`),
  ]
);

export const proofFiles = pgTable(
  'proof_files',
  {
    filename: text('filename').primaryKey(),
    reportId: uuid('report_id')
      .notNull()
      .references(() => reports.id, { onDelete: 'cascade' }),
    mimeType: text('mime_type').notNull().default('image/webp'),
    byteSize: integer('byte_size').notNull(),
    data: bytea('data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_proof_files_report_id').on(table.reportId)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actor: text('actor').notNull().default('system'),
    action: text('action').notNull(),
    targetId: text('target_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_created').on(table.createdAt),
    index('idx_audit_logs_action_target_created').on(table.action, table.targetId, table.createdAt),
  ]
);

export type ScammerRow = typeof scammers.$inferSelect;
export type ReportRow = typeof reports.$inferSelect;
export type ProofFileRow = typeof proofFiles.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
