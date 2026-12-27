import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const ADMIN_COOKIE_NAME = 'shtegu_mod_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;

interface SessionPayload {
  actor: string;
  exp: number;
}

function getSecret(): string | null {
  const raw = process.env.ADMIN_SECRET?.trim();
  if (!raw || raw.length < 16 || raw.startsWith('replace_with_')) return null;
  return raw;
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
  return crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

export function createAdminSessionToken(actorInput = 'mod-1'): string {
  const secret = getSecret();
  if (!secret) throw new Error('Moderation endpoint disabled.');
  const actor = actorInput.trim().slice(0, 40).replace(/[^a-zA-Z0-9_.:-]/g, '') || 'mod-1';
  const payload: SessionPayload = {
    actor,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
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
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      actor: typeof parsed.actor === 'string' && parsed.actor ? parsed.actor : 'mod-1',
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  if (!isAdminEnabled()) return null;
  const store = await cookies();
  const raw = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(raw);
}
