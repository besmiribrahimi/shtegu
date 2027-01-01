import type { TokenChain } from './constants';
import { isValidTokenCa } from './normalize';

export interface TokenTxnWindow {
  buys: number;
  sells: number;
}

export interface TokenTradeItem {
  txHash: string;
  kind: 'buy' | 'sell';
  volumeUsd: number;
  tokenAmount: number;
  maker: string;
  timestamp: string;
}

export interface RugCheckRisk {
  name: string;
  level: string;
  description: string;
  score: number;
}

export interface RugCheckSummary {
  score: number;
  scoreNormalised: number;
  lpLockedPct: number | null;
  creator: string | null;
  insidersDetected: number | null;
  risks: RugCheckRisk[];
}

export interface TokenIntelResponse {
  ca: string;
  chain: TokenChain;
  found: boolean;
  isDemoFallback: boolean;
  dexId: string | null;
  pairAddress: string | null;
  pairUrl: string | null;
  priceUsd: string | null;
  liquidityUsd: number | null;
  marketCap: number | null;
  fdv: number | null;
  priceChange24h: number | null;
  volume24h: number | null;
  txns: {
    m5: TokenTxnWindow;
    h1: TokenTxnWindow;
    h6: TokenTxnWindow;
    h24: TokenTxnWindow;
  };
  rugCheck: RugCheckSummary | null;
  trades: TokenTradeItem[];
}

const CACHE_TTL_MS = 60_000;
const MAX_INTEL_CACHE_ENTRIES = 500;
const globalForTokenIntel = globalThis as unknown as {
  __tokenIntelCache?: Map<string, { expiresAt: number; data: TokenIntelResponse }>;
  __tokenIntelInFlight?: Map<string, Promise<TokenIntelResponse>>;
};
const intelCache = globalForTokenIntel.__tokenIntelCache ?? new Map();
globalForTokenIntel.__tokenIntelCache = intelCache;
const intelInFlight = globalForTokenIntel.__tokenIntelInFlight ?? new Map();
globalForTokenIntel.__tokenIntelInFlight = intelInFlight;

function setIntelCache(key: string, data: TokenIntelResponse, ttlMs = CACHE_TTL_MS): void {
  if (intelCache.has(key)) intelCache.delete(key);
  while (intelCache.size >= MAX_INTEL_CACHE_ENTRIES) {
    const oldest = intelCache.keys().next().value;
    if (!oldest) break;
    intelCache.delete(oldest);
  }
  intelCache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

interface DexPairRaw {
  chainId?: string;
  dexId?: string;
  pairAddress?: string;
  url?: string;
  priceUsd?: string;
  fdv?: number;
  marketCap?: number;
  liquidity?: { usd?: number };
  priceChange?: { h24?: number };
  volume?: { h24?: number };
  txns?: {
    m5?: { buys?: number; sells?: number };
    h1?: { buys?: number; sells?: number };
    h6?: { buys?: number; sells?: number };
    h24?: { buys?: number; sells?: number };
  };
}

interface GeckoTradeRaw {
  attributes?: {
    tx_hash?: string;
    block_timestamp?: string;
    tx_from_address?: string;
    kind?: string;
    from_token_address?: string;
    to_token_address?: string;
    from_token_amount?: string;
    to_token_amount?: string;
    volume_in_usd?: string;
  };
}

function mapDexChainToGeckoNetwork(chainId: string | undefined, fallback: TokenChain): string | null {
  const c = (chainId || '').toLowerCase();
  if (c === 'solana' || (!c && fallback === 'SOL')) return 'solana';
  if (c === 'bsc' || (!c && fallback === 'BSC')) return 'bsc';
  if (c === 'ethereum' || (!c && fallback === 'ETH')) return 'eth';
  if (c === 'base' || (!c && fallback === 'BASE')) return 'base';
  return null;
}

function buildSimulatedDemoFallback(ca: string, chain: TokenChain, rugCheck: RugCheckSummary | null): TokenIntelResponse {
  const now = Date.now();
  const sampleMakers =
    chain === 'SOL'
      ? [
          '7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9',
          '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
          '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
          '3kM9xP4wQ7zR8nV2pQ6xW9kM4yH7dF1sJ5bN8mT2cL6v',
          '8dF1sJ5bN8mT2cL6vK9xP4wQ7zR8nV2pQ6xW9kM4yH7d',
        ]
      : [
          '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
          '0x8aB3c91D2e4F5678901234567890AbCdEf129901',
          '0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD',
          '0x9c8b7a6543210fedcba9876543210fedcba98765',
          '0x1111111254fb6c44bac0bed2854e76f90643097d',
        ];

  const demoRows: Array<{ kind: 'buy' | 'sell'; usd: number; tokens: number; minsAgo: number }> = [
    { kind: 'sell', usd: 42150, tokens: 184_200_000, minsAgo: 4 },
    { kind: 'sell', usd: 19840, tokens: 86_500_000, minsAgo: 7 },
    { kind: 'buy', usd: 1420, tokens: 5_100_000, minsAgo: 9 },
    { kind: 'sell', usd: 31400, tokens: 112_000_000, minsAgo: 12 },
    { kind: 'buy', usd: 890, tokens: 2_950_000, minsAgo: 16 },
    { kind: 'sell', usd: 54900, tokens: 210_000_000, minsAgo: 21 },
  ];

  const trades: TokenTradeItem[] = demoRows.map((row, idx) => ({
    txHash:
      chain === 'SOL'
        ? `${idx + 1}DemoRugTx${ca.slice(0, 12)}BundleDumpSig${idx + 10}`
        : `0x${String(idx + 1).repeat(8)}${ca.replace(/^0x/, '').slice(0, 32)}demo0000`,
    kind: row.kind,
    volumeUsd: row.usd,
    tokenAmount: row.tokens,
    maker: sampleMakers[idx % sampleMakers.length]!,
    timestamp: new Date(now - row.minsAgo * 60_000).toISOString(),
  }));

  return {
    ca,
    chain,
    found: false,
    isDemoFallback: true,
    dexId: chain === 'SOL' ? 'pumpfun (dead pool)' : 'dex (dead pool)',
    pairAddress: null,
    pairUrl: null,
    priceUsd: '0.00000012',
    liquidityUsd: 0,
    marketCap: 1200,
    fdv: 1200,
    priceChange24h: -99.4,
    volume24h: 184_500,
    txns: {
      m5: { buys: 0, sells: 3 },
      h1: { buys: 2, sells: 19 },
      h6: { buys: 41, sells: 188 },
      h24: { buys: 312, sells: 1490 },
    },
    rugCheck,
    trades,
  };
}

/**
 * Fetches live DexScreener pair stats + buy/sell ratios, GeckoTerminal swap trades,
 * and RugCheck risk score with 60s caching. Returns a clearly labeled demo fallback for dead mock CAs.
 */
export async function fetchTokenIntel(rawCa: string, chain: TokenChain): Promise<TokenIntelResponse> {
  const ca = rawCa.trim();
  const cacheKey = `${chain}:${ca.toLowerCase()}`;
  const now = Date.now();

  const cached = intelCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    intelCache.delete(cacheKey);
    intelCache.set(cacheKey, cached);
    return cached.data;
  }

  if (!isValidTokenCa(ca)) {
    return buildSimulatedDemoFallback(ca, chain, null);
  }

  const pending = intelInFlight.get(cacheKey);
  if (pending) return pending;

  const task = loadTokenIntelUncached(ca, chain, cacheKey).finally(() => {
    intelInFlight.delete(cacheKey);
  });
  intelInFlight.set(cacheKey, task);
  return task;
}

async function loadTokenIntelUncached(
  ca: string,
  chain: TokenChain,
  cacheKey: string
): Promise<TokenIntelResponse> {

  const rugCheckPromise: Promise<RugCheckSummary | null> =
    chain === 'SOL'
      ? fetch(`https://api.rugcheck.xyz/v1/tokens/${encodeURIComponent(ca)}/report`, {
          signal: AbortSignal.timeout(4500),
          headers: { Accept: 'application/json' },
        })
          .then(async (r) => {
            if (!r.ok) return null;
            const raw = (await r.json()) as {
              score?: number;
              score_normalised?: number;
              lpLockedPct?: number;
              creator?: string | null;
              graphInsidersDetected?: number;
              risks?: Array<{ name?: string; level?: string; description?: string; score?: number }>;
            };
            if (typeof raw.score !== 'number' && typeof raw.score_normalised !== 'number') {
              return null;
            }
            return {
              score: raw.score ?? 0,
              scoreNormalised: raw.score_normalised ?? 0,
              lpLockedPct: typeof raw.lpLockedPct === 'number' ? raw.lpLockedPct : null,
              creator: typeof raw.creator === 'string' && raw.creator.length >= 32 ? raw.creator : null,
              insidersDetected:
                typeof raw.graphInsidersDetected === 'number' ? raw.graphInsidersDetected : null,
              risks: (raw.risks ?? []).slice(0, 6).map((risk) => ({
                name: risk.name ?? 'Risk Flag',
                level: risk.level ?? 'info',
                description: risk.description ?? '',
                score: risk.score ?? 0,
              })),
            };
          })
          .catch(() => null)
      : Promise.resolve(null);

  let topPair: DexPairRaw | null = null;
  try {
    const dexRes = await fetch(
      `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(ca)}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (dexRes.ok) {
      const json = (await dexRes.json()) as { pairs?: DexPairRaw[] | null };
      const pairs = Array.isArray(json.pairs) ? json.pairs : [];
      const sorted = [...pairs].sort(
        (a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0)
      );
      topPair = sorted[0] ?? null;
    }
  } catch {
    topPair = null;
  }

  const rugCheck = await rugCheckPromise;

  if (!topPair || !topPair.pairAddress) {
    const fallback = buildSimulatedDemoFallback(ca, chain, rugCheck);
    setIntelCache(cacheKey, fallback);
    return fallback;
  }

  const network = mapDexChainToGeckoNetwork(topPair.chainId, chain);
  let trades: TokenTradeItem[] = [];

  if (network && topPair.pairAddress) {
    try {
      const gtRes = await fetch(
        `https://api.geckoterminal.com/api/v2/networks/${network}/pools/${encodeURIComponent(topPair.pairAddress)}/trades`,
        {
          signal: AbortSignal.timeout(4500),
          headers: { Accept: 'application/json' },
        }
      );
      if (gtRes.ok) {
        const gtJson = (await gtRes.json()) as { data?: GeckoTradeRaw[] };
        const items = Array.isArray(gtJson.data) ? gtJson.data : [];
        trades = items.slice(0, 25).map((item) => {
          const attrs = item.attributes ?? {};
          const kind: 'buy' | 'sell' = attrs.kind === 'sell' ? 'sell' : 'buy';
          const isToTarget =
            (attrs.to_token_address ?? '').toLowerCase() === ca.toLowerCase();
          const tokenAmtRaw = isToTarget
            ? Number(attrs.to_token_amount ?? 0)
            : Number(attrs.from_token_amount ?? 0);
          return {
            txHash: attrs.tx_hash ?? '',
            kind,
            volumeUsd: Number(attrs.volume_in_usd ?? 0),
            tokenAmount: Number.isFinite(tokenAmtRaw) ? tokenAmtRaw : 0,
            maker: attrs.tx_from_address ?? '',
            timestamp: attrs.block_timestamp ?? new Date().toISOString(),
          };
        });
      }
    } catch {
      trades = [];
    }
  }

  const result: TokenIntelResponse = {
    ca,
    chain,
    found: true,
    isDemoFallback: false,
    dexId: topPair.dexId ?? null,
    pairAddress: topPair.pairAddress ?? null,
    pairUrl: topPair.url ?? null,
    priceUsd: topPair.priceUsd ?? null,
    liquidityUsd: typeof topPair.liquidity?.usd === 'number' ? topPair.liquidity.usd : null,
    marketCap: typeof topPair.marketCap === 'number' ? topPair.marketCap : null,
    fdv: typeof topPair.fdv === 'number' ? topPair.fdv : null,
    priceChange24h: typeof topPair.priceChange?.h24 === 'number' ? topPair.priceChange.h24 : null,
    volume24h: typeof topPair.volume?.h24 === 'number' ? topPair.volume.h24 : null,
    txns: {
      m5: { buys: topPair.txns?.m5?.buys ?? 0, sells: topPair.txns?.m5?.sells ?? 0 },
      h1: { buys: topPair.txns?.h1?.buys ?? 0, sells: topPair.txns?.h1?.sells ?? 0 },
      h6: { buys: topPair.txns?.h6?.buys ?? 0, sells: topPair.txns?.h6?.sells ?? 0 },
      h24: { buys: topPair.txns?.h24?.buys ?? 0, sells: topPair.txns?.h24?.sells ?? 0 },
    },
    rugCheck,
    trades,
  };

  setIntelCache(cacheKey, result);
  return result;
}
