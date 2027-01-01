import { isValidTokenCa } from './normalize';

export interface TokenLiveMeta {
  ca: string;
  found: boolean;
  chainId: string | null;
  dexId: string | null;
  pairAddress: string | null;
  pairUrl: string | null;
  priceUsd: string | null;
  marketCap: number | null;
  fdv: number | null;
  liquidityUsd: number | null;
  priceChange24h: number | null;
  statusBadge: 'Dead / $0 Liquidity' | 'Low Liquidity' | 'Active Pool' | 'Unindexed';
}

interface DexScreenerPair {
  chainId?: string;
  dexId?: string;
  pairAddress?: string;
  url?: string;
  priceUsd?: string;
  fdv?: number;
  marketCap?: number;
  liquidity?: { usd?: number };
  priceChange?: { h24?: number };
}

interface DexScreenerResponse {
  pairs?: DexScreenerPair[] | null;
}

const CACHE_TTL_MS = 60_000;
const MAX_TOKEN_CACHE_ENTRIES = 1000;
const globalForTokenMeta = globalThis as unknown as {
  __tokenMetaCache?: Map<string, { expiresAt: number; data: TokenLiveMeta }>;
  __tokenMetaInFlight?: Map<string, Promise<TokenLiveMeta>>;
};
const tokenCache = globalForTokenMeta.__tokenMetaCache ?? new Map();
globalForTokenMeta.__tokenMetaCache = tokenCache;
const tokenInFlight = globalForTokenMeta.__tokenMetaInFlight ?? new Map();
globalForTokenMeta.__tokenMetaInFlight = tokenInFlight;

function setTokenCache(key: string, data: TokenLiveMeta): void {
  if (tokenCache.has(key)) tokenCache.delete(key);
  while (tokenCache.size >= MAX_TOKEN_CACHE_ENTRIES) {
    const oldest = tokenCache.keys().next().value;
    if (!oldest) break;
    tokenCache.delete(oldest);
  }
  tokenCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

/**
 * Fetches live price, market cap, liquidity, and 24h change from DexScreener's free public API
 * with 60s LRU caching, in-flight deduplication, and strict CA validation.
 */
export async function fetchTokenLiveMeta(rawCa: string): Promise<TokenLiveMeta> {
  const ca = rawCa.trim();
  if (!isValidTokenCa(ca)) {
    return {
      ca,
      found: false,
      chainId: null,
      dexId: null,
      pairAddress: null,
      pairUrl: null,
      priceUsd: null,
      marketCap: null,
      fdv: null,
      liquidityUsd: null,
      priceChange24h: null,
      statusBadge: 'Unindexed',
    };
  }

  const key = ca.toLowerCase();
  const now = Date.now();
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > now) {
    tokenCache.delete(key);
    tokenCache.set(key, cached);
    return cached.data;
  }

  const pending = tokenInFlight.get(key);
  if (pending) return pending;

  const task = (async (): Promise<TokenLiveMeta> => {
    try {
      const res = await fetch(
        `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(ca)}`,
        {
          signal: AbortSignal.timeout(4500),
          next: { revalidate: 60 },
        }
      );

      if (!res.ok) {
        throw new Error(`DexScreener HTTP ${res.status}`);
      }

      const json = (await res.json()) as DexScreenerResponse;
      const pairs = Array.isArray(json.pairs) ? json.pairs : [];
      const sorted = [...pairs].sort(
        (a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0)
      );
      const top = sorted[0];

      if (!top) {
        const result: TokenLiveMeta = {
          ca,
          found: false,
          chainId: null,
          dexId: null,
          pairAddress: null,
          pairUrl: null,
          priceUsd: null,
          marketCap: null,
          fdv: null,
          liquidityUsd: 0,
          priceChange24h: null,
          statusBadge: 'Dead / $0 Liquidity',
        };
        setTokenCache(key, result);
        return result;
      }

      const liquidityUsd = typeof top.liquidity?.usd === 'number' ? top.liquidity.usd : 0;
      const statusBadge: TokenLiveMeta['statusBadge'] =
        liquidityUsd <= 50
          ? 'Dead / $0 Liquidity'
          : liquidityUsd < 2500
            ? 'Low Liquidity'
            : 'Active Pool';

      const result: TokenLiveMeta = {
        ca,
        found: true,
        chainId: top.chainId ?? null,
        dexId: top.dexId ?? null,
        pairAddress: top.pairAddress ?? null,
        pairUrl: top.url ?? null,
        priceUsd: top.priceUsd ?? null,
        marketCap: typeof top.marketCap === 'number' ? top.marketCap : null,
        fdv: typeof top.fdv === 'number' ? top.fdv : null,
        liquidityUsd,
        priceChange24h: typeof top.priceChange?.h24 === 'number' ? top.priceChange.h24 : null,
        statusBadge,
      };

      setTokenCache(key, result);
      return result;
    } catch {
      return {
        ca,
        found: false,
        chainId: null,
        dexId: null,
        pairAddress: null,
        pairUrl: null,
        priceUsd: null,
        marketCap: null,
        fdv: null,
        liquidityUsd: null,
        priceChange24h: null,
        statusBadge: 'Unindexed',
      };
    }
  })().finally(() => {
    tokenInFlight.delete(key);
  });

  tokenInFlight.set(key, task);
  return task;
}
