import crypto from 'node:crypto';
import { and, eq, gte } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { auditLogs, db } from '@/db';

export const ADMIN_COOKIE_NAME = 'shtegu_mod_session';
export const ADMIN_SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours

export interface SessionPayload {
  actor: string;
  jti: string;
  iat: number;
  exp: number;
}

const globalForAuth = globalThis as unknown as {
  __revokedSessionJtis?: Set<string>;
};

const revokedJtis = globalForAuth.__revokedSessionJtis ?? new Set<string>();
globalForAuth.__revokedSessionJtis = revokedJtis;

function getSecret(): string | null {
  const raw = process.env.ADMIN_SECRET?.trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  if (!raw || raw.length < 16 || raw.startsWith('replace_with_')) return null;
  return raw;
}

function deriveSigningKey(secret: string): Buffer {
  return crypto.createHmac('sha256', secret).update('shtegu:admin-session:v1').digest();
}

export function isAdminEnabled(): boolean {
  return Boolean(getSecret());
}

/**
 * Constant-time check against ADMIN_SECRET using SHA-256 digests to eliminate length side channels.
 */
export function verifyAdminSecret(candidate: string): boolean {
  const secret = getSecret();
  if (!secret || !candidate) return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', deriveSigningKey(secret))
    .update(encodedPayload)
    .digest('base64url');
}

export function createAdminSessionToken(actorInput = 'mod-1'): { token: string; jti: string } {
  const secret = getSecret();
  if (!secret) throw new Error('Moderation endpoint disabled.');
  const actor = actorInput.trim().slice(0, 40).replace(/[^a-zA-Z0-9_.:-]/g, '') || 'mod-1';
  const nowSec = Math.floor(Date.now() / 1000);
  const jti = crypto.randomUUID();
  const payload: SessionPayload = {
    actor,
    jti,
    iat: nowSec,
    exp: nowSec + ADMIN_SESSION_TTL_SEC,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded, secret);
  return { token: `${encoded}.${sig}`, jti };
}

export function verifyAdminSessionToken(token: string | undefined): SessionPayload | null {
  const secret = getSecret();
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded, secret);
  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !parsed ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.jti !== 'string' ||
      parsed.jti.length < 16 ||
      parsed.exp < nowSec ||
      parsed.iat > nowSec + 60
    ) {
      return null;
    }
    return {
      actor: typeof parsed.actor === 'string' && parsed.actor ? parsed.actor : 'mod-1',
      jti: parsed.jti,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function markSessionRevoked(jti: string): void {
  revokedJtis.add(jti);
  if (revokedJtis.size > 2000) {
    const oldest = revokedJtis.values().next().value;
    if (oldest) revokedJtis.delete(oldest);
  }
}

async function isSessionRevoked(jti: string, iat: number): Promise<boolean> {
  if (revokedJtis.has(jti)) return true;

  try {
    const issuedFloor = new Date(Math.max(0, (iat - 5) * 1000));
    const rows = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, 'MOD_LOGOUT'),
          eq(auditLogs.targetId, jti),
          gte(auditLogs.createdAt, issuedFloor)
        )
      )
      .limit(1);

    if (rows.length > 0) {
      markSessionRevoked(jti);
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  if (!isAdminEnabled()) return null;
  const store = await cookies();
  const raw = store.get(ADMIN_COOKIE_NAME)?.value;
  const session = verifyAdminSessionToken(raw);
  if (!session) return null;
  if (await isSessionRevoked(session.jti, session.iat)) {
    return null;
  }
  return session;
}

export function getAdminCookieOptions(expired = false) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: expired ? 0 : ADMIN_SESSION_TTL_SEC,
  };
}
