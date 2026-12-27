export interface BtcAddressIntel {
  kind: 'address';
  address: string;
  confirmedBalanceSats: number;
  unconfirmedBalanceSats: number;
  txCount: number;
  totalReceivedSats: number;
  totalSpentSats: number;
  hasUnconfirmedRbfRisk: boolean;
  recentTxIds: Array<{ txid: string; confirmed: boolean; rbfEnabled: boolean; feeSats: number }>;
  explorerUrl: string;
}

export interface BtcTxIntel {
  kind: 'tx';
  txid: string;
  confirmed: boolean;
  blockHeight: number | null;
  blockTime: number | null;
  feeSats: number;
  vsize: number;
  feeRateSatVb: number;
  totalOutputSats: number;
  rbfEnabled: boolean;
  unconfirmedRbfRisk: boolean;
  inputCount: number;
  outputCount: number;
  explorerUrl: string;
}

export type BtcLiveIntel = BtcAddressIntel | BtcTxIntel;

const MEMPOOL_BASE = 'https://mempool.space/api';

interface MempoolTxInput {
  sequence?: number;
}

interface MempoolTxOutput {
  value?: number;
}

interface MempoolTx {
  txid: string;
  fee?: number;
  weight?: number;
  size?: number;
  vin?: MempoolTxInput[];
  vout?: MempoolTxOutput[];
  status?: {
    confirmed?: boolean;
    block_height?: number;
    block_time?: number;
  };
}

interface MempoolAddressStats {
  address: string;
  chain_stats?: {
    funded_txo_sum?: number;
    spent_txo_sum?: number;
    tx_count?: number;
  };
  mempool_stats?: {
    funded_txo_sum?: number;
    spent_txo_sum?: number;
    tx_count?: number;
  };
}

function isTxRbfOptIn(tx: MempoolTx): boolean {
  return (tx.vin ?? []).some((input) => typeof input.sequence === 'number' && input.sequence < 0xfffffffe);
}

/**
 * Fetches live public BTC address state & mempool unconfirmed RBF signals from mempool.space.
 */
export async function fetchBtcAddressIntel(address: string): Promise<BtcAddressIntel | null> {
  try {
    const [addrRes, txsRes] = await Promise.all([
      fetch(`${MEMPOOL_BASE}/address/${encodeURIComponent(address)}`, {
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 30 },
      }),
      fetch(`${MEMPOOL_BASE}/address/${encodeURIComponent(address)}/txs`, {
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 30 },
      }),
    ]);

    if (!addrRes.ok) return null;
    const addr = (await addrRes.json()) as MempoolAddressStats;
    const txs = txsRes.ok ? ((await txsRes.json()) as MempoolTx[]) : [];

    const chainFunded = addr.chain_stats?.funded_txo_sum ?? 0;
    const chainSpent = addr.chain_stats?.spent_txo_sum ?? 0;
    const memFunded = addr.mempool_stats?.funded_txo_sum ?? 0;
    const memSpent = addr.mempool_stats?.spent_txo_sum ?? 0;
    const txCount = (addr.chain_stats?.tx_count ?? 0) + (addr.mempool_stats?.tx_count ?? 0);

    const recentTxIds = txs.slice(0, 5).map((tx) => {
      const confirmed = Boolean(tx.status?.confirmed);
      const rbfEnabled = isTxRbfOptIn(tx);
      return {
        txid: tx.txid,
        confirmed,
        rbfEnabled,
        feeSats: tx.fee ?? 0,
      };
    });

    const hasUnconfirmedRbfRisk = recentTxIds.some((t) => !t.confirmed && t.rbfEnabled);

    return {
      kind: 'address',
      address,
      confirmedBalanceSats: chainFunded - chainSpent,
      unconfirmedBalanceSats: memFunded - memSpent,
      txCount,
      totalReceivedSats: chainFunded + memFunded,
      totalSpentSats: chainSpent + memSpent,
      hasUnconfirmedRbfRisk,
      recentTxIds,
      explorerUrl: `https://mempool.space/address/${encodeURIComponent(address)}`,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches live public BTC transaction metadata & opt-in RBF double-spend warning from mempool.space.
 */
export async function fetchBtcTxIntel(txid: string): Promise<BtcTxIntel | null> {
  try {
    const res = await fetch(`${MEMPOOL_BASE}/tx/${encodeURIComponent(txid)}`, {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;

    const tx = (await res.json()) as MempoolTx;
    const confirmed = Boolean(tx.status?.confirmed);
    const rbfEnabled = isTxRbfOptIn(tx);
    const vsize = tx.weight ? Math.max(1, Math.ceil(tx.weight / 4)) : Math.max(1, tx.size ?? 1);
    const feeSats = tx.fee ?? 0;
    const totalOutputSats = (tx.vout ?? []).reduce((sum, out) => sum + (out.value ?? 0), 0);

    return {
      kind: 'tx',
      txid,
      confirmed,
      blockHeight: tx.status?.block_height ?? null,
      blockTime: tx.status?.block_time ?? null,
      feeSats,
      vsize,
      feeRateSatVb: Number((feeSats / vsize).toFixed(1)),
      totalOutputSats,
      rbfEnabled,
      unconfirmedRbfRisk: !confirmed && rbfEnabled,
      inputCount: (tx.vin ?? []).length,
      outputCount: (tx.vout ?? []).length,
      explorerUrl: `https://mempool.space/tx/${encodeURIComponent(txid)}`,
    };
  } catch {
    return null;
  }
}

export function formatSatsToBtc(sats: number): string {
  return (sats / 100_000_000).toFixed(6);
}
