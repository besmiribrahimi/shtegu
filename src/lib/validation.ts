import { z } from 'zod';
import { SCAM_TAGS, WALLET_CHAINS } from './constants';
import { normalizeXHandle } from './normalize';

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
      if (!/^https?:\/\/.+/i.test(v)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Archive URL must start with http:// or https://',
        });
        return z.NEVER;
      }
      return v;
    }),
  turnstileToken: z.string().optional(),
});
