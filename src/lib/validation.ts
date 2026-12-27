import { z } from 'zod';
import { SCAM_TAGS, WALLET_CHAINS } from './constants';
import { normalizeXHandle } from './normalize';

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
  'mempool.space',
  'solscan.io',
  'etherscan.io',
  'basescan.org',
  'bscscan.com',
  'arbiscan.io',
  'dexscreener.com',
  'rugcheck.xyz',
  'birdeye.so',
  'gmgn.ai',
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
            'Archive URL must be an https:// link to a supported archive or explorer domain (e.g., archive.ph, web.archive.org, x.com, solscan.io, etherscan.io, mempool.space).',
        });
        return z.NEVER;
      }
      return safe.toString();
    }),
  turnstileToken: z.string().optional(),
});
