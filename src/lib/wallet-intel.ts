import { fetchBtcAddressIntel, formatSatsToBtc } from './btc';
import { WALLET_CHAINS, type WalletChain } from './constants';
import { isKnownVerifiedWallet } from './lookup';
import { getWalletExplorerUrl } from './normalize';

export interface WalletTxSummary {
  hash: string;
  type: string;
  amountLabel: string;
  status: 'Confirmed' | 'Pending' | 'Failed';
  timestamp: string | null;
  explorerUrl: string;
}

export interface WalletIntelResponse {
  address: string;
  chain: WalletChain;
  source: string;
  balanceLabel: string | null;
  txCountLabel: string | null;
  rbfWarning: boolean;
  explorerUrl: string;
  transactions: WalletTxSummary[];
}

const BTC_RE = /^(bc1[a-zA-HJ-NP-Z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/;
const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
const SOL_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const CACHE_TTL_MS = 120_000;
const MAX_WALLET_CACHE_ENTRIES = 500;
const globalForWalletIntel = globalThis as unknown as {
  __walletIntelCache?: Map<string, { expiresAt: number; data: WalletIntelResponse }>;
  __walletIntelInFlight?: Map<string, Promise<WalletIntelResponse>>;
};
const walletCache = globalForWalletIntel.__walletIntelCache ?? new Map();
globalForWalletIntel.__walletIntelCache = walletCache;
const walletInFlight = globalForWalletIntel.__walletIntelInFlight ?? new Map();
globalForWalletIntel.__walletIntelInFlight = walletInFlight;

function setWalletCache(key: string, data: WalletIntelResponse): void {
  if (walletCache.has(key)) walletCache.delete(key);
  while (walletCache.size >= MAX_WALLET_CACHE_ENTRIES) {
    const oldest = walletCache.keys().next().value;
    if (!oldest) break;
    walletCache.delete(oldest);
  }
  walletCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

export function isValidWalletAddressForChain(chain: WalletChain, address: string): boolean {
  const clean = address.trim();
  if (chain === 'BTC') return BTC_RE.test(clean);
  if (chain === 'SOL') return SOL_RE.test(clean);
  return EVM_RE.test(clean);
}

export function normalizeWalletChainParam(raw: string | null, address: string): WalletChain | null {
  const upper = (raw ?? '').trim().toUpperCase();
  if (WALLET_CHAINS.includes(upper as WalletChain)) {
    return upper as WalletChain;
  }
  if (BTC_RE.test(address)) return 'BTC';
  if (EVM_RE.test(address)) return 'ETH';
  if (SOL_RE.test(address)) return 'SOL';
  return null;
}

async function fetchSolWalletIntel(address: string): Promise<WalletIntelResponse> {
  const explorerUrl = getWalletExplorerUrl('SOL', address);
  const heliusKey = process.env.HELIUS_API_KEY?.trim();

  // Only spend paid Helius credits on wallets linked to verified dossiers
  if (heliusKey && (await isKnownVerifiedWallet('SOL', address))) {
    try {
      const hRes = await fetch(
        `https://api.helius.xyz/v1/wallet/${encodeURIComponent(address)}/history?limit=15&api-key=${encodeURIComponent(heliusKey)}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (hRes.ok) {
        const items = (await hRes.json()) as Array<{
          signature?: string;
          type?: string;
          description?: string;
          timestamp?: number;
          transactionError?: unknown;
        }>;
        if (Array.isArray(items)) {
          return {
            address,
            chain: 'SOL',
            source: 'Helius Enhanced History',
            balanceLabel: null,
            txCountLabel: `${items.length}+ recent`,
            rbfWarning: false,
            explorerUrl,
            transactions: items.slice(0, 15).map((tx) => ({
              hash: tx.signature ?? '',
              type: tx.type ?? 'TX',
              amountLabel: tx.description ? tx.description.slice(0, 72) : 'Solana transaction',
              status: tx.transactionError ? 'Failed' : 'Confirmed',
              timestamp:
                typeof tx.timestamp === 'number'
                  ? new Date(tx.timestamp * 1000).toISOString()
                  : null,
              explorerUrl: `https://solscan.io/tx/${encodeURIComponent(tx.signature ?? '')}`,
            })),
          };
        }
      }
    } catch {
      // Fall through to Solana public RPC cleanly
    }
  }

  // Fallback: Solana public mainnet-beta RPC
  try {
    const rpcBody = JSON.stringify([
      { jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] },
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'getSignaturesForAddress',
        params: [address, { limit: 15 }],
      },
    ]);
    const rpcRes = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: rpcBody,
      signal: AbortSignal.timeout(5000),
    });

    if (rpcRes.ok) {
      const rpcJson = (await rpcRes.json()) as Array<{
        id?: number;
        result?:
          | { value?: number }
          | Array<{
              signature?: string;
              blockTime?: number | null;
              err?: unknown;
              confirmationStatus?: string;
              slot?: number;
            }>;
      }>;

      const balResp = rpcJson.find((r) => r.id === 1)?.result as { value?: number } | undefined;
      const sigResp = rpcJson.find((r) => r.id === 2)?.result;
      const sigs = Array.isArray(sigResp) ? sigResp : [];

      const solBalance =
        typeof balResp?.value === 'number' ? `${(balResp.value / 1e9).toFixed(4)} SOL` : null;

      return {
        address,
        chain: 'SOL',
        source: 'Solana Public RPC',
        balanceLabel: solBalance,
        txCountLabel: `${sigs.length} recent sigs`,
        rbfWarning: false,
        explorerUrl,
        transactions: sigs.slice(0, 15).map((sig) => ({
          hash: sig.signature ?? '',
          type: 'ON-CHAIN TX',
          amountLabel: sig.slot ? `Slot #${sig.slot.toLocaleString('en-US')}` : 'Solana signature',
          status: sig.err ? 'Failed' : sig.confirmationStatus === 'processed' ? 'Pending' : 'Confirmed',
          timestamp:
            typeof sig.blockTime === 'number'
              ? new Date(sig.blockTime * 1000).toISOString()
              : null,
          explorerUrl: `https://solscan.io/tx/${encodeURIComponent(sig.signature ?? '')}`,
        })),
      };
    }
  } catch {
    // Graceful empty fallback
  }

  return {
    address,
    chain: 'SOL',
    source: 'Solana Explorer',
    balanceLabel: null,
    txCountLabel: null,
    rbfWarning: false,
    explorerUrl,
    transactions: [],
  };
}

async function fetchEvmWalletIntel(
  address: string,
  chain: 'BSC' | 'ETH' | 'BASE' | 'ROBINHOOD'
): Promise<WalletIntelResponse> {
  const explorerUrl = getWalletExplorerUrl(chain, address);

  if (chain === 'ROBINHOOD' || chain === 'BASE' || chain === 'ETH') {
    const apiBase =
      chain === 'ROBINHOOD'
        ? 'https://robinhoodchain.blockscout.com/api/v2'
        : chain === 'BASE'
          ? 'https://base.blockscout.com/api/v2'
          : 'https://eth.blockscout.com/api/v2';

    const txExplorerPrefix =
      chain === 'ROBINHOOD'
        ? 'https://robinhoodchain.blockscout.com/tx/'
        : chain === 'BASE'
          ? 'https://basescan.org/tx/'
          : 'https://etherscan.io/tx/';

    try {
      const [addrRes, txsRes] = await Promise.all([
        fetch(`${apiBase}/addresses/${encodeURIComponent(address)}`, {
          signal: AbortSignal.timeout(4000),
          headers: { Accept: 'application/json' },
        }),
        fetch(`${apiBase}/addresses/${encodeURIComponent(address)}/transactions`, {
          signal: AbortSignal.timeout(4000),
          headers: { Accept: 'application/json' },
        }),
      ]);

      const addrJson = addrRes.ok
        ? ((await addrRes.json()) as { coin_balance?: string })
        : null;
      const txsJson = txsRes.ok
        ? ((await txsRes.json()) as {
            items?: Array<{
              hash?: string;
              method?: string | null;
              value?: string;
              status?: string;
              timestamp?: string;
            }>;
          })
        : null;

      const coinWei = addrJson?.coin_balance ? Number(addrJson.coin_balance) / 1e18 : null;
      const items = Array.isArray(txsJson?.items) ? txsJson.items.slice(0, 15) : [];

      return {
        address,
        chain,
        source: `${chain} Blockscout`,
        balanceLabel: coinWei !== null && Number.isFinite(coinWei) ? `${coinWei.toFixed(4)} ETH` : null,
        txCountLabel: `${items.length} recent`,
        rbfWarning: false,
        explorerUrl,
        transactions: items.map((tx) => {
          const valEth = tx.value ? Number(tx.value) / 1e18 : 0;
          return {
            hash: tx.hash ?? '',
            type: tx.method ? tx.method.toUpperCase() : 'TRANSFER',
            amountLabel: valEth > 0 ? `${valEth.toFixed(4)} ETH` : 'Contract interaction',
            status: tx.status === 'error' ? 'Failed' : 'Confirmed',
            timestamp: tx.timestamp ?? null,
            explorerUrl: `${txExplorerPrefix}${encodeURIComponent(tx.hash ?? '')}`,
          };
        }),
      };
    } catch {
      // Fallback safely to explorer links
    }
  }

  return {
    address,
    chain,
    source: `${chain} Explorer`,
    balanceLabel: null,
    txCountLabel: null,
    rbfWarning: false,
    explorerUrl,
    transactions: [],
  };
}

/**
 * Fetches live balance and recent transactions for BTC (Mempool.space),
 * SOL (Helius or Solana public RPC), and EVM/Robinhood chains with 60s caching.
 */
export async function fetchWalletIntel(
  rawAddress: string,
  chain: WalletChain
): Promise<WalletIntelResponse> {
  const address = rawAddress.trim();
  const cacheKey = `${chain}:${address.toLowerCase()}`;
  const now = Date.now();

  const cached = walletCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    walletCache.delete(cacheKey);
    walletCache.set(cacheKey, cached);
    return cached.data;
  }

  const pending = walletInFlight.get(cacheKey);
  if (pending) return pending;

  const task = (async (): Promise<WalletIntelResponse> => {
    let result: WalletIntelResponse;

    if (chain === 'BTC') {
      const btc = await fetchBtcAddressIntel(address);
      result = btc
        ? {
            address,
            chain: 'BTC',
            source: 'mempool.space',
            balanceLabel: `${formatSatsToBtc(btc.confirmedBalanceSats)} BTC`,
            txCountLabel: `${btc.txCount.toLocaleString('en-US')} total txs`,
            rbfWarning: btc.hasUnconfirmedRbfRisk,
            explorerUrl: btc.explorerUrl,
            transactions: btc.recentTxIds.map((tx) => ({
              hash: tx.txid,
              type: tx.rbfEnabled ? 'BTC TX (RBF)' : 'BTC TX',
              amountLabel: `Fee ${tx.feeSats.toLocaleString('en-US')} sats`,
              status: tx.confirmed ? 'Confirmed' : 'Pending',
              timestamp: null,
              explorerUrl: `https://mempool.space/tx/${encodeURIComponent(tx.txid)}`,
            })),
          }
        : {
            address,
            chain: 'BTC',
            source: 'mempool.space',
            balanceLabel: null,
            txCountLabel: null,
            rbfWarning: false,
            explorerUrl: getWalletExplorerUrl('BTC', address),
            transactions: [],
          };
    } else if (chain === 'SOL') {
      result = await fetchSolWalletIntel(address);
    } else {
      result = await fetchEvmWalletIntel(address, chain);
    }

    setWalletCache(cacheKey, result);
    return result;
  })().finally(() => {
    walletInFlight.delete(cacheKey);
  });

  walletInFlight.set(cacheKey, task);
  return task;
}
