import type { TokenChain, WalletChain } from '@/lib/constants';

export type QueryKind = 'handle' | 'x_user_id' | 'btc_address' | 'btc_txid' | 'sol_address' | 'evm_address';

export interface ParsedLookupQuery {
  raw: string;
  normalized: string;
  kind: QueryKind;
}

const RESERVED_X_PATHS = new Set([
  'home',
  'explore',
  'notifications',
  'messages',
  'i',
  'search',
  'settings',
  'intent',
  'compose',
  'hashtag',
  'share',
  'login',
  'signup',
]);

const BTC_ADDRESS_RE = /^(bc1[a-zA-HJ-NP-Z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/;
const BTC_TXID_RE = /^[0-9a-fA-F]{64}$/;
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const SOL_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const X_ID_RE = /^\d{4,22}$/;
const X_HANDLE_RE = /^[a-z0-9_]{1,15}$/;

function extractXHandle(input: string, preserveCase: boolean): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed) || /(?:x\.com|twitter\.com)\//i.test(trimmed)) {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const url = new URL(withProto);
      const host = url.hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com') {
        const seg = url.pathname.split('/').filter(Boolean)[0] ?? '';
        const clean = seg.replace(/^@/, '');
        const lower = clean.toLowerCase();
        if (clean && !RESERVED_X_PATHS.has(lower) && X_HANDLE_RE.test(lower)) {
          return preserveCase ? clean : lower;
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  const candidate = trimmed.replace(/^@+/, '');
  const lower = candidate.toLowerCase();
  if (X_HANDLE_RE.test(lower)) {
    return preserveCase ? candidate : lower;
  }
  return null;
}

/**
 * Extracts and normalizes an X handle from `@handle`, plain handle, or x.com/twitter.com URLs.
 */
export function normalizeXHandle(input: string): string | null {
  return extractXHandle(input, false);
}

/**
 * Extracts a valid X handle while preserving original capitalization (e.g. `CryptoScamLens`).
 */
export function normalizeXHandleDisplay(input: string): string | null {
  return extractXHandle(input, true);
}

/**
 * Classifies any search bar input into X handle, X User ID, BTC address/TXID, SOL CA/wallet, or EVM address.
 */
export function parseLookupQuery(rawInput: string): ParsedLookupQuery | null {
  const raw = rawInput.trim();
  if (!raw || raw.length > 200) return null;

  // Accept mempool.space direct links cleanly
  const mempoolTx = raw.match(/mempool\.space\/(?:[a-z]+\/)?tx\/([0-9a-fA-F]{64})/i);
  if (mempoolTx?.[1]) {
    return { raw, normalized: mempoolTx[1].toLowerCase(), kind: 'btc_txid' };
  }
  const mempoolAddr = raw.match(/mempool\.space\/(?:[a-z]+\/)?address\/([a-zA-Z0-9]{25,90})/i);
  if (mempoolAddr?.[1] && BTC_ADDRESS_RE.test(mempoolAddr[1])) {
    return { raw, normalized: mempoolAddr[1], kind: 'btc_address' };
  }

  if (BTC_TXID_RE.test(raw)) {
    return { raw, normalized: raw.toLowerCase(), kind: 'btc_txid' };
  }
  if (BTC_ADDRESS_RE.test(raw)) {
    return { raw, normalized: raw, kind: 'btc_address' };
  }
  if (EVM_ADDRESS_RE.test(raw)) {
    return { raw, normalized: raw.toLowerCase(), kind: 'evm_address' };
  }
  if (X_ID_RE.test(raw)) {
    return { raw, normalized: raw, kind: 'x_user_id' };
  }

  // Try X handle/URL before Sol address because 1..15-char alphanumeric handles could look subset-compatible
  const xHandle = normalizeXHandle(raw);
  if (xHandle) {
    return { raw, normalized: xHandle, kind: 'handle' };
  }

  if (SOL_ADDRESS_RE.test(raw)) {
    return { raw, normalized: raw, kind: 'sol_address' };
  }

  return { raw, normalized: raw.toLowerCase().replace(/^@+/, ''), kind: 'handle' };
}

export function getWalletExplorerUrl(chain: WalletChain, address: string): string {
  const enc = encodeURIComponent(address.trim());
  switch (chain) {
    case 'BTC':
      return `https://mempool.space/address/${enc}`;
    case 'SOL':
      return `https://solscan.io/account/${enc}`;
    case 'BSC':
      return `https://bscscan.com/address/${enc}`;
    case 'ETH':
      return `https://etherscan.io/address/${enc}`;
    case 'BASE':
      return `https://basescan.org/address/${enc}`;
    case 'ROBINHOOD':
      return `https://robinhoodchain.blockscout.com/address/${enc}`;
  }
}

export interface ExplorerLinkItem {
  label: string;
  url: string;
}

export function getTokenExplorerLinks(chain: TokenChain, ca: string): ExplorerLinkItem[] {
  const enc = encodeURIComponent(ca.trim());
  switch (chain) {
    case 'SOL':
      return [
        { label: 'Pump.fun', url: `https://pump.fun/coin/${enc}` },
        { label: 'Solscan', url: `https://solscan.io/token/${enc}` },
        { label: 'DexScreener', url: `https://dexscreener.com/solana/${enc}` },
        { label: 'Bubblemaps', url: `https://app.bubblemaps.io/sol/token/${enc}` },
        { label: 'RugCheck', url: `https://rugcheck.xyz/tokens/${enc}` },
      ];
    case 'BSC':
      return [
        { label: 'BscScan', url: `https://bscscan.com/token/${enc}` },
        { label: 'DexScreener', url: `https://dexscreener.com/bsc/${enc}` },
        { label: 'Bubblemaps', url: `https://app.bubblemaps.io/bsc/token/${enc}` },
      ];
    case 'ROBINHOOD':
      return [
        { label: 'Robinhood Explorer', url: `https://robinhoodchain.blockscout.com/token/${enc}` },
        { label: 'DexScreener', url: `https://dexscreener.com/search?q=${enc}` },
      ];
    case 'ETH':
      return [
        { label: 'Etherscan', url: `https://etherscan.io/token/${enc}` },
        { label: 'DexScreener', url: `https://dexscreener.com/ethereum/${enc}` },
        { label: 'Bubblemaps', url: `https://app.bubblemaps.io/eth/token/${enc}` },
      ];
    case 'BASE':
      return [
        { label: 'BaseScan', url: `https://basescan.org/token/${enc}` },
        { label: 'DexScreener', url: `https://dexscreener.com/base/${enc}` },
        { label: 'Bubblemaps', url: `https://app.bubblemaps.io/base/token/${enc}` },
      ];
  }
}

export function getTxExplorerUrl(chain: TokenChain, txHash: string): string {
  const enc = encodeURIComponent(txHash.trim());
  switch (chain) {
    case 'SOL':
      return `https://solscan.io/tx/${enc}`;
    case 'BSC':
      return `https://bscscan.com/tx/${enc}`;
    case 'ROBINHOOD':
      return `https://robinhoodchain.blockscout.com/tx/${enc}`;
    case 'ETH':
      return `https://etherscan.io/tx/${enc}`;
    case 'BASE':
      return `https://basescan.org/tx/${enc}`;
  }
}

export function getTxOrCaExplorerUrl(value: string): string {
  const clean = value.trim();
  if (BTC_TXID_RE.test(clean)) return `https://mempool.space/tx/${clean}`;
  if (BTC_ADDRESS_RE.test(clean)) return `https://mempool.space/address/${encodeURIComponent(clean)}`;
  if (EVM_ADDRESS_RE.test(clean)) return `https://etherscan.io/address/${encodeURIComponent(clean)}`;
  if (/^0x[a-fA-F0-9]{64}$/.test(clean)) return `https://etherscan.io/tx/${clean}`;
  if (SOL_ADDRESS_RE.test(clean)) return `https://solscan.io/token/${encodeURIComponent(clean)}`;
  return `https://solscan.io/tx/${encodeURIComponent(clean)}`;
}

export function isValidTokenCa(value: string): boolean {
  const clean = value.trim();
  return SOL_ADDRESS_RE.test(clean) || EVM_ADDRESS_RE.test(clean);
}
