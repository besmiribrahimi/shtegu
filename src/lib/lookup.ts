import { and, desc, eq, sql } from 'drizzle-orm';
import { db, reports, scammers, type ReportRow, type ScammerRow } from '@/db';
import { fetchBtcAddressIntel, fetchBtcTxIntel, type BtcLiveIntel } from '@/lib/btc';
import type {
  AssociateAccount,
  LinkedWallet,
  RelatedLink,
  RuggedToken,
  TrustState,
} from '@/lib/constants';
import { parseLookupQuery, type QueryKind } from '@/lib/normalize';
import { fetchTokenLiveMeta, type TokenLiveMeta } from '@/lib/token-meta';
import { isValidUuid } from '@/lib/validation';

export interface PublicReportSummary {
  id: string;
  submittedHandle: string;
  reportedBy: string | null;
  scamType: string;
  description: string;
  archiveUrl: string | null;
  txidOrCa: string | null;
  proofImages: string[];
  status: string;
  createdAt: string;
}

export interface PublicScammerProfile {
  id: string;
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
  location: string | null;
  usernameChangesCount: number | null;
  tags: string[];
  linkedWallets: LinkedWallet[];
  ruggedTokens: RuggedToken[];
  relatedLinks: RelatedLink[];
  associates: AssociateAccount[];
  totalEstimatedStolenUsd: number;
  trustState: TrustState;
  severity: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  reports: PublicReportSummary[];
}

export interface PublicDirectoryEntry {
  id: string;
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
  tags: string[];
  linkedWalletsCount: number;
  ruggedTokensCount: number;
  totalEstimatedStolenUsd: number;
  trustState: TrustState;
  severity: string;
  updatedAt: string;
}

export interface LookupResult {
  valid: boolean;
  found: boolean;
  query: string;
  normalizedQuery: string | null;
  queryKind: QueryKind | null;
  profile: PublicScammerProfile | null;
  matchedAssociate: string | null;
  btcIntel: BtcLiveIntel | null;
  tokenIntel: TokenLiveMeta | null;
}

function serializeReport(r: ReportRow): PublicReportSummary {
  return {
    id: r.id,
    submittedHandle: r.submittedHandle,
    reportedBy: r.reportedBy ?? null,
    scamType: r.scamType,
    description: r.description,
    archiveUrl: r.archiveUrl,
    txidOrCa: r.txidOrCa,
    proofImages: r.proofImages ?? [],
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  };
}

function serializeScammer(s: ScammerRow, approvedReports: ReportRow[]): PublicScammerProfile {
  return {
    id: s.id,
    xUserId: s.xUserId,
    currentHandle: s.currentHandle,
    handleHistory: s.handleHistory ?? [],
    location: s.location ?? null,
    usernameChangesCount: s.usernameChangesCount ?? null,
    tags: s.tags ?? [],
    linkedWallets: s.linkedWallets ?? [],
    ruggedTokens: s.ruggedTokens ?? [],
    relatedLinks: s.relatedLinks ?? [],
    associates: s.associates ?? [],
    totalEstimatedStolenUsd: s.totalEstimatedStolenUsd ?? 0,
    trustState: s.trustState,
    severity: s.severity,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    reports: approvedReports.map(serializeReport),
  };
}

async function findVerifiedByHandle(handle: string): Promise<ScammerRow | null> {
  const byCurrent = await db
    .select()
    .from(scammers)
    .where(and(eq(scammers.status, 'verified'), eq(scammers.currentHandle, handle)))
    .limit(1);
  if (byCurrent[0]) return byCurrent[0];

  const byHistory = await db
    .select()
    .from(scammers)
    .where(
      and(
        eq(scammers.status, 'verified'),
        sql`${scammers.handleHistory} @> ${JSON.stringify([handle])}::jsonb`
      )
    )
    .limit(1);
  if (byHistory[0]) return byHistory[0];

  const byAssociate = await db
    .select()
    .from(scammers)
    .where(
      and(
        eq(scammers.status, 'verified'),
        sql`EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${scammers.associates}) AS a
          WHERE lower(a->>'handle') = lower(${handle})
        )`
      )
    )
    .limit(1);
  return byAssociate[0] ?? null;
}

async function findVerifiedByWalletOrTokenOrTx(normalizedValue: string): Promise<ScammerRow | null> {
  const walletMatches = await db
    .select()
    .from(scammers)
    .where(
      and(
        eq(scammers.status, 'verified'),
        sql`EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${scammers.linkedWallets}) AS w
          WHERE lower(w->>'address') = lower(${normalizedValue})
        )`
      )
    )
    .limit(1);

  if (walletMatches[0]) return walletMatches[0];

  const tokenMatches = await db
    .select()
    .from(scammers)
    .where(
      and(
        eq(scammers.status, 'verified'),
        sql`EXISTS (
          SELECT 1
          FROM jsonb_array_elements(${scammers.ruggedTokens}) AS t
          WHERE lower(t->>'ca') = lower(${normalizedValue})
             OR lower(COALESCE(t->>'txHash', '')) = lower(${normalizedValue})
        )`
      )
    )
    .limit(1);

  if (tokenMatches[0]) return tokenMatches[0];

  const reportMatch = await db
    .select({ scammerId: reports.scammerId })
    .from(reports)
    .where(
      and(
        eq(reports.status, 'approved'),
        sql`lower(${reports.txidOrCa}) = lower(${normalizedValue})`
      )
    )
    .limit(1);

  if (reportMatch[0]) {
    const parent = await db
      .select()
      .from(scammers)
      .where(and(eq(scammers.id, reportMatch[0].scammerId), eq(scammers.status, 'verified')))
      .limit(1);
    return parent[0] ?? null;
  }

  return null;
}

/**
 * Resolves a search bar query against verified intelligence dossiers, live BTC mempool signals,
 * and live DexScreener token metadata for CA lookups.
 */
export async function lookupIntelligence(rawQuery: string): Promise<LookupResult> {
  const parsed = parseLookupQuery(rawQuery);
  if (!parsed) {
    return {
      valid: false,
      found: false,
      query: rawQuery,
      normalizedQuery: null,
      queryKind: null,
      profile: null,
      matchedAssociate: null,
      btcIntel: null,
      tokenIntel: null,
    };
  }

  const btcPromise: Promise<BtcLiveIntel | null> =
    parsed.kind === 'btc_address'
      ? fetchBtcAddressIntel(parsed.normalized)
      : parsed.kind === 'btc_txid'
        ? fetchBtcTxIntel(parsed.normalized)
        : Promise.resolve(null);

  const tokenPromise: Promise<TokenLiveMeta | null> =
    parsed.kind === 'sol_address' || parsed.kind === 'evm_address'
      ? fetchTokenLiveMeta(parsed.normalized).then((meta) => (meta.found ? meta : null))
      : Promise.resolve(null);

  let matchedScammer: ScammerRow | null = null;

  if (parsed.kind === 'handle') {
    matchedScammer = await findVerifiedByHandle(parsed.normalized);
  } else if (parsed.kind === 'x_user_id') {
    const rows = await db
      .select()
      .from(scammers)
      .where(
        and(
          eq(scammers.status, 'verified'),
          sql`(${scammers.xUserId} = ${parsed.normalized} OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(${scammers.associates}) AS a
            WHERE a->>'xUserId' = ${parsed.normalized}
          ))`
        )
      )
      .limit(1);
    matchedScammer = rows[0] ?? null;
  } else {
    matchedScammer = await findVerifiedByWalletOrTokenOrTx(parsed.normalized);
  }

  let profile: PublicScammerProfile | null = null;
  let matchedAssociate: string | null = null;
  if (matchedScammer) {
    const approvedReports = await db
      .select()
      .from(reports)
      .where(and(eq(reports.scammerId, matchedScammer.id), eq(reports.status, 'approved')))
      .orderBy(desc(reports.createdAt));
    profile = serializeScammer(matchedScammer, approvedReports);

    if (parsed.kind === 'handle') {
      const qLower = parsed.normalized.toLowerCase();
      const isDirect =
        profile.currentHandle.toLowerCase() === qLower ||
        profile.handleHistory.some((h) => h.toLowerCase() === qLower);
      if (!isDirect) {
        const assoc = profile.associates.find((a) => a.handle.toLowerCase() === qLower);
        if (assoc) matchedAssociate = assoc.handle;
      }
    } else if (parsed.kind === 'x_user_id' && profile.xUserId !== parsed.normalized) {
      const assoc = profile.associates.find((a) => a.xUserId === parsed.normalized);
      if (assoc) matchedAssociate = assoc.handle;
    }
  }

  const [btcIntel, tokenIntel] = await Promise.all([btcPromise, tokenPromise]);

  return {
    valid: true,
    found: profile !== null,
    query: parsed.raw,
    normalizedQuery: parsed.normalized,
    queryKind: parsed.kind,
    profile,
    matchedAssociate,
    btcIntel,
    tokenIntel,
  };
}

const DIRECTORY_CACHE_TTL_MS = 30_000;
const DOSSIER_CACHE_TTL_MS = 30_000;
const KNOWN_WALLET_CACHE_TTL_MS = 60_000;

const globalForLookupCache = globalThis as unknown as {
  __directoryCache?: Map<string, { expiresAt: number; data: PublicDirectoryEntry[] }>;
  __dossierCache?: Map<string, { expiresAt: number; data: PublicScammerProfile | null }>;
  __knownWalletCache?: Map<string, { expiresAt: number; known: boolean }>;
};

const directoryCache = globalForLookupCache.__directoryCache ?? new Map();
globalForLookupCache.__directoryCache = directoryCache;

const dossierCache = globalForLookupCache.__dossierCache ?? new Map();
globalForLookupCache.__dossierCache = dossierCache;

const knownWalletCache = globalForLookupCache.__knownWalletCache ?? new Map();
globalForLookupCache.__knownWalletCache = knownWalletCache;

function lruSet<T>(cache: Map<string, T>, key: string, value: T, maxEntries: number): void {
  if (cache.has(key)) cache.delete(key);
  while (cache.size >= maxEntries) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    cache.delete(oldest);
  }
  cache.set(key, value);
}

/**
 * Checks whether a wallet address belongs to a verified dossier (cached 60s).
 * Used to avoid spending paid upstream RPC/Helius credits on arbitrary external addresses.
 */
export async function isKnownVerifiedWallet(chain: string, address: string): Promise<boolean> {
  const cleanAddr = address.trim();
  const key = `${chain.toUpperCase()}:${cleanAddr.toLowerCase()}`;
  const now = Date.now();
  const cached = knownWalletCache.get(key);
  if (cached && cached.expiresAt > now) {
    knownWalletCache.delete(key);
    knownWalletCache.set(key, cached);
    return cached.known;
  }

  try {
    const rows = await db
      .select({ id: scammers.id })
      .from(scammers)
      .where(
        and(
          eq(scammers.status, 'verified'),
          sql`EXISTS (
            SELECT 1
            FROM jsonb_array_elements(${scammers.linkedWallets}) AS w
            WHERE lower(w->>'address') = lower(${cleanAddr})
          )`
        )
      )
      .limit(1);

    const known = rows.length > 0;
    lruSet(knownWalletCache, key, { expiresAt: now + KNOWN_WALLET_CACHE_TTL_MS, known }, 500);
    return known;
  } catch {
    return false;
  }
}

/**
 * Fetches public verified profiles filtered by 3-state trust verdict for the directory view.
 */
export async function getPublicDirectory(stateFilter?: string): Promise<PublicDirectoryEntry[]> {
  const validFilter =
    stateFilter === 'black' || stateFilter === 'yellow' || stateFilter === 'green'
      ? stateFilter
      : null;

  const cacheKey = validFilter ?? 'all';
  const now = Date.now();
  const cached = directoryCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const rows = await db
    .select()
    .from(scammers)
    .where(
      validFilter
        ? and(eq(scammers.status, 'verified'), eq(scammers.trustState, validFilter))
        : eq(scammers.status, 'verified')
    )
    .orderBy(desc(scammers.totalEstimatedStolenUsd), desc(scammers.updatedAt))
    .limit(60);

  const data = rows.map((row) => ({
    id: row.id,
    xUserId: row.xUserId,
    currentHandle: row.currentHandle,
    handleHistory: row.handleHistory ?? [],
    tags: row.tags ?? [],
    linkedWalletsCount: (row.linkedWallets ?? []).length,
    ruggedTokensCount: (row.ruggedTokens ?? []).length,
    totalEstimatedStolenUsd: row.totalEstimatedStolenUsd ?? 0,
    trustState: row.trustState,
    severity: row.severity,
    updatedAt: row.updatedAt.toISOString(),
  }));

  lruSet(directoryCache, cacheKey, { expiresAt: now + DIRECTORY_CACHE_TTL_MS, data }, 8);
  return data;
}

/**
 * Fetches a verified dossier by UUID for `/scammer/[id]` with short-TTL LRU caching.
 * Live on-chain wallet telemetry is loaded lazily via `/api/v1/wallet-intel` on the client.
 */
export async function getVerifiedDossierById(id: string): Promise<{
  profile: PublicScammerProfile | null;
}> {
  if (!isValidUuid(id)) {
    return { profile: null };
  }

  const cacheKey = id.toLowerCase();
  const now = Date.now();
  const cached = dossierCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    dossierCache.delete(cacheKey);
    dossierCache.set(cacheKey, cached);
    return { profile: cached.data };
  }

  const rows = await db
    .select()
    .from(scammers)
    .where(and(eq(scammers.id, id), eq(scammers.status, 'verified')))
    .limit(1);

  const scammer = rows[0];
  if (!scammer) {
    lruSet(dossierCache, cacheKey, { expiresAt: now + 15_000, data: null }, 200);
    return { profile: null };
  }

  const approvedReports = await db
    .select()
    .from(reports)
    .where(and(eq(reports.scammerId, scammer.id), eq(reports.status, 'approved')))
    .orderBy(desc(reports.createdAt));

  const profile = serializeScammer(scammer, approvedReports);
  lruSet(dossierCache, cacheKey, { expiresAt: now + DOSSIER_CACHE_TTL_MS, data: profile }, 200);

  return { profile };
}
