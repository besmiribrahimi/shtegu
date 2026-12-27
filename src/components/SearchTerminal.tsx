'use client';

import { useState, useRef, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  History,
  Loader2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { LookupResult } from '@/lib/lookup';
import { formatSatsToBtc } from '@/lib/btc';

export function SearchTerminal() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setResult(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/lookup?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as LookupResult & { error?: string };
      if (!res.ok) {
        setResult(null);
        setError(data.error ?? 'Unable to look up target.');
      } else {
        setResult(data);
      }
    } catch {
      setResult(null);
      setError('Network error while querying database.');
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  };

  const profile = result?.profile ?? null;
  const btcIntel = result?.btcIntel ?? null;

  return (
    <div className="w-full max-w-2xl mx-auto px-4">
      <form onSubmit={handleSearch} className="relative">
        <div className="flex items-center rounded-lg border border-[#27272A] bg-[#111113] focus-within:border-zinc-500 transition-colors px-3.5 py-2.5">
          <Search className="w-4 h-4 text-zinc-500 shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @handle, x.com URL, X ID, BTC / SOL / EVM wallet or TXID..."
            aria-label="Search X handle, user ID, wallet, or transaction ID"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
          />
          {query && !loading && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear query"
              className="p-1 text-zinc-500 hover:text-zinc-200 transition-colors mr-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="ml-1 px-3 py-1.5 rounded bg-zinc-100 text-[#09090B] text-xs font-medium hover:bg-white disabled:opacity-50 transition-colors shrink-0 inline-flex items-center gap-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Scan</span>}
          </button>
        </div>
      </form>

      <div className="mt-2.5 flex items-center justify-end px-1">
        <Link
          href="/submit"
          className="text-xs text-zinc-500 hover:text-zinc-200 transition-colors"
        >
          Report account
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#F59E0B]/40 bg-[#111113] p-4 text-xs text-[#F59E0B] font-mono">
          {error}
        </div>
      )}

      {/* Inline History & Intelligence Popup */}
      {result && !error && (
        <div className="mt-4 rounded-lg border border-[#27272A] bg-[#111113] overflow-hidden">
          {profile ? (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#EF4444]">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Flagged Threat Actor · {profile.severity}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-mono font-semibold text-zinc-100">
                      @{profile.currentHandle}
                    </span>
                    {profile.xUserId && (
                      <span className="text-xs font-mono text-zinc-500">
                        ID: {profile.xUserId}
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/scammer/${profile.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#27272A] bg-[#09090B] text-xs font-mono text-zinc-200 hover:border-zinc-500 hover:text-white transition-colors"
                >
                  <span>Full Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5">
                {profile.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded border border-[#EF4444]/30 bg-[#EF4444]/10 text-[11px] font-mono text-[#EF4444]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Handle Rebrand History */}
              <div className="rounded border border-[#27272A] bg-[#09090B] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
                  <History className="w-3 h-3" />
                  <span>Recorded Handle History</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  {profile.handleHistory.map((handle, idx) => (
                    <div key={`${handle}-${idx}`} className="flex items-center gap-1.5">
                      <span
                        className={
                          handle === profile.currentHandle
                            ? 'text-zinc-100 font-semibold'
                            : 'text-zinc-400'
                        }
                      >
                        @{handle}
                      </span>
                      {idx < profile.handleHistory.length - 1 && (
                        <ArrowRight className="w-3 h-3 text-zinc-600" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Summary of Linked Wallets & Latest Report */}
              {profile.linkedWallets.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Linked Wallets ({profile.linkedWallets.length})
                  </p>
                  <div className="space-y-1">
                    {profile.linkedWallets.slice(0, 3).map((w, i) => (
                      <div
                        key={`${w.address}-${i}`}
                        className="flex items-center justify-between gap-2 text-xs font-mono rounded border border-[#27272A] bg-[#09090B] px-2.5 py-1.5"
                      >
                        <span className="text-zinc-300 truncate">
                          <span className="text-zinc-500 mr-2">[{w.chain}]</span>
                          {w.address}
                        </span>
                        {w.label && <span className="text-zinc-500 shrink-0 hidden sm:inline">{w.label}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profile.reports[0] && (
                <p className="text-xs text-zinc-400 leading-relaxed border-t border-[#27272A] pt-3 line-clamp-3">
                  {profile.reports[0].description}
                </p>
              )}
            </div>
          ) : (
            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#10B981]">No verified flags found</p>
                  <p className="text-xs font-mono text-zinc-500">
                    Target: {result.normalizedQuery}
                  </p>
                </div>
              </div>
              <Link
                href={`/submit${result.queryKind === 'handle' && result.normalizedQuery ? `?handle=${encodeURIComponent(result.normalizedQuery)}` : ''}`}
                className="text-xs font-mono text-zinc-400 hover:text-zinc-100 underline underline-offset-4"
              >
                Submit proof
              </Link>
            </div>
          )}

          {/* Live BTC Mempool Scanner Panel (shown when querying BTC address or TXID) */}
          {btcIntel && (
            <div className="border-t border-[#27272A] bg-[#09090B]/80 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Live BTC Mempool Telemetry
                </span>
                <a
                  href={btcIntel.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-mono text-zinc-400 hover:text-zinc-100"
                >
                  <span>mempool.space</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {btcIntel.kind === 'address' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Confirmed</div>
                    <div className="text-zinc-200 mt-0.5">
                      {formatSatsToBtc(btcIntel.confirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Unconfirmed</div>
                    <div className="text-zinc-200 mt-0.5">
                      {formatSatsToBtc(btcIntel.unconfirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5 col-span-2 sm:col-span-1">
                    <div className="text-zinc-500 text-[10px] uppercase">Transactions</div>
                    <div className="text-zinc-200 mt-0.5">{btcIntel.txCount}</div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Status</div>
                    <div className={btcIntel.confirmed ? 'text-[#10B981] mt-0.5' : 'text-[#F59E0B] mt-0.5'}>
                      {btcIntel.confirmed ? `Conf #${btcIntel.blockHeight}` : 'Unconfirmed'}
                    </div>
                  </div>
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Total Output</div>
                    <div className="text-zinc-200 mt-0.5">
                      {formatSatsToBtc(btcIntel.totalOutputSats)} BTC
                    </div>
                  </div>
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Fee Rate</div>
                    <div className="text-zinc-200 mt-0.5">{btcIntel.feeRateSatVb} sat/vB</div>
                  </div>
                  <div className="rounded border border-[#27272A] bg-[#111113] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">RBF Signal</div>
                    <div className={btcIntel.unconfirmedRbfRisk ? 'text-[#EF4444] mt-0.5' : 'text-zinc-300 mt-0.5'}>
                      {btcIntel.rbfEnabled ? 'Opt-In RBF' : 'Final'}
                    </div>
                  </div>
                </div>
              )}

              {((btcIntel.kind === 'address' && btcIntel.hasUnconfirmedRbfRisk) ||
                (btcIntel.kind === 'tx' && btcIntel.unconfirmedRbfRisk)) && (
                <div className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 flex items-center gap-2 text-xs text-[#F59E0B] font-mono">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Warning: Unconfirmed Replace-By-Fee (RBF) transaction detected — do not trust 0-conf settlement.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
