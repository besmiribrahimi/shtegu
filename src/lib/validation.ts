import { z } from 'zod';
import {
  SCAM_TAGS,
  SCAMMER_STATUSES,
  SEVERITIES,
  TOKEN_CHAINS,
  TRUST_STATES,
  WALLET_CHAINS,
} from './constants';
import { isValidTokenCa, normalizeXHandle, normalizeXHandleDisplay } from './normalize';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}

const ALLOWED_ARCHIVE_HOSTS = new Set([
  'archive.ph',
  'archive.is',
  'archive.today',
  'archive.md',
  'archive.vn',
  'archive.li',
  'archive.fo',
  'web.archive.org',
  'x.com',
  'twitter.com',
  't.me',
  'mempool.space',
  'solscan.io',
  'etherscan.io',
  'basescan.org',
  'bscscan.com',
  'arbiscan.io',
  'robinhoodchain.blockscout.com',
  'pump.fun',
  'app.bubblemaps.io',
  'dexscreener.com',
  'rugcheck.xyz',
  'birdeye.so',
  'gmgn.ai',
  'shtegu.app',
  'cedardaosecrets.com',
]);

export function parseSafeArchiveUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!ALLOWED_ARCHIVE_HOSTS.has(host)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const linkedWalletSchema = z.object({
  chain: z.enum(WALLET_CHAINS),
  address: z.string().trim().min(20).max(128),
  label: z.string().trim().max(64).optional(),
  estimatedStolenUsd: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    }),
});

export const ruggedTokenSchema = z.object({
  name: z.string().trim().min(1).max(64),
  ticker: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .transform((t) => (t.startsWith('$') ? t.toUpperCase() : `$${t.toUpperCase()}`)),
  ca: z
    .string()
    .trim()
    .refine((v) => isValidTokenCa(v), 'Token CA must be a valid Solana or EVM address.'),
  chain: z.enum(TOKEN_CHAINS),
  rugType: z.string().trim().min(1).max(48),
  estimatedStolenUsd: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    }),
  ruggedAt: z.string().trim().max(32).optional(),
  txHash: z.string().trim().max(128).optional(),
  xUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine((v) => !v || Boolean(parseSafeArchiveUrl(v)), 'Invalid token X URL.'),
  telegramUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .refine((v) => !v || Boolean(parseSafeArchiveUrl(v)), 'Invalid token Telegram URL.'),
});

export const relatedLinkSchema = z.object({
  label: z.string().trim().min(1).max(64),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => Boolean(parseSafeArchiveUrl(v)), 'Related link must use an approved https:// host.'),
  kind: z.enum(['x', 'telegram', 'website', 'other']).optional(),
});

export const associateAccountSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .transform((val, ctx) => {
      const clean = normalizeXHandleDisplay(val);
      if (!clean) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Associate must have a valid X handle.',
        });
        return z.NEVER;
      }
      return clean;
    }),
  label: z.string().trim().max(48).optional(),
  xUserId: z
    .string()
    .trim()
    .max(24)
    .nullable()
    .optional(),
});

export const submitReportSchema = z.object({
  submittedHandle: z
    .string()
    .trim()
    .min(1, 'X handle or profile URL is required.')
    .max(200)
    .transform((val, ctx) => {
      const normalized = normalizeXHandle(val);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Enter a valid X (@handle) or x.com / twitter.com profile URL.',
        });
        return z.NEVER;
      }
      return normalized;
    }),
  scamType: z.enum(SCAM_TAGS),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters.')
    .max(2000, 'Description must be under 2000 characters.'),
  txidOrCa: z
    .string()
    .trim()
    .max(128)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  archiveUrl: z
    .string()
    .trim()
    .max(400)
    .optional()
    .transform((v, ctx) => {
      if (!v || v.length === 0) return null;
      const safe = parseSafeArchiveUrl(v);
      if (!safe) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'Archive URL must be an https:// link to a supported archive or explorer domain (e.g., archive.ph, web.archive.org, x.com, pump.fun, solscan.io, robinhoodchain.blockscout.com).',
        });
        return z.NEVER;
      }
      return safe.toString();
    }),
  reportedBy: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (!v || v.trim().length === 0) return null;
      const clean = normalizeXHandleDisplay(v);
      if (!clean) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Credit X handle must be a valid @handle or x.com URL.',
        });
        return z.NEVER;
      }
      return clean;
    }),
  submittedWallets: z.array(linkedWalletSchema).max(10).optional().default([]),
  submittedTokens: z.array(ruggedTokenSchema).max(10).optional().default([]),
  turnstileToken: z.string().optional(),
});

export const adminLoginSchema = z.object({
  secret: z.string().min(1, 'Credentials are required.'),
  actor: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : 'mod-1')),
});

export const adminPatchScammerSchema = z.object({
  status: z.enum(SCAMMER_STATUSES).optional(),
  trustState: z.enum(TRUST_STATES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  totalEstimatedStolenUsd: z
    .union([z.number(), z.string()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    }),
  xUserId: z
    .string()
    .trim()
    .max(24)
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      if (!/^\d{4,22}$/.test(v)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Permanent X User ID must be 4-22 digits.',
        });
        return z.NEVER;
      }
      return v;
    }),
  currentHandle: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      const n = normalizeXHandle(v);
      if (!n) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Invalid X handle.',
        });
        return z.NEVER;
      }
      return n;
    }),
  handleHistory: z
    .array(z.string().trim().min(1).max(32))
    .max(50)
    .optional()
    .transform((arr) =>
      arr
        ? [...new Set(arr.map((h) => h.replace(/^@+/, '').toLowerCase()).filter((h) => /^[a-z0-9_]{1,15}$/.test(h)))]
        : undefined
    ),
  location: z
    .string()
    .trim()
    .max(120, 'Location must be under 120 characters.')
    .nullable()
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      return v;
    }),
  usernameChangesCount: z
    .union([z.number(), z.string()])
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      const n = Math.round(Number(v));
      if (!Number.isFinite(n) || n < 0 || n > 100000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Username changes count must be a non-negative integer.',
        });
        return z.NEVER;
      }
      return n;
    }),
  tags: z.array(z.enum(SCAM_TAGS)).max(6).optional(),
  linkedWallets: z.array(linkedWalletSchema).max(20).optional(),
  ruggedTokens: z.array(ruggedTokenSchema).max(30).optional(),
  relatedLinks: z.array(relatedLinkSchema).max(16).optional(),
  associates: z.array(associateAccountSchema).max(60).optional(),
  reportAction: z.enum(['approve_all', 'reject_all']).optional(),
});

export const adminReviewReportSchema = z.object({
  action: z.enum(['approve', 'reject', 'reopen']),
  verifyDossier: z.boolean().optional(),
  mergeEvidence: z.boolean().optional().default(true),
  trustState: z.enum(TRUST_STATES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  xUserId: z
    .string()
    .trim()
    .max(24)
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      if (!/^\d{4,22}$/.test(v)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Permanent X User ID must be 4-22 digits.',
        });
        return z.NEVER;
      }
      return v;
    }),
  rejectPendingDossier: z.boolean().optional(),
  reportedBy: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      if (v === null || v.trim().length === 0) return null;
      const clean = normalizeXHandleDisplay(v);
      if (!clean) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Credit X handle must be a valid @handle or x.com URL.',
        });
        return z.NEVER;
      }
      return clean;
    }),
});
