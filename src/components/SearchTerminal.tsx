'use client';

import { useState, useRef, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  History,
  Loader2,
  Search,
  ShieldPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { LookupResult } from '@/lib/lookup';
import { formatSatsToBtc } from '@/lib/btc';
import { TrustBadge } from './TrustBadge';

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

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
        setError(data.error ?? 'Unable to scan query.');
      } else {
        setResult(data);
      }
    } catch {
      setResult(null);
      setError('Network error while scanning database.');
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
  const tokenIntel = result?.tokenIntel ?? null;

  return (
    <div className="w-full max-w-2xl mx-auto px-4 space-y-5 text-center">
      <div className="space-y-2 max-w-xl mx-auto">
        <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#09090B]">
          On-Chain &amp; X Threat Intelligence
        </h1>
        <p className="text-sm text-[#52525B]">
          Verify X handles, permanent X IDs, rugged token CAs, and SOL / BTC / Robinhood wallets.
        </p>
      </div>

      <form onSubmit={handleSearch} className="relative">
        <div className="glass-card rounded-2xl px-4 py-2.5 flex items-center focus-within:border-zinc-400 transition-all">
          <Search className="w-4 h-4 text-[#52525B] shrink-0 mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @handle, x.com URL, X ID, Token CA, or SOL / BTC / Robinhood..."
            aria-label="Search X handle, user ID, wallet, or token CA"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-sm font-mono text-[#09090B] placeholder:text-zinc-400 focus:outline-none"
          />
          {query && !loading && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear query"
              className="p-1 text-zinc-400 hover:text-[#09090B] transition-colors mr-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="ml-1 px-4 py-1.5 rounded-xl bg-[#09090B] text-white text-xs font-medium hover:bg-zinc-800 disabled:opacity-50 transition-colors shrink-0 inline-flex items-center gap-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Scan</span>}
          </button>
        </div>
      </form>

      {!result && !error && (
        <div className="glass-card rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 p-1.5 rounded-xl bg-zinc-100 border border-zinc-200/80 text-[#09090B] shrink-0">
              <ShieldPlus className="w-4 h-4" />
            </span>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-[#09090B]">
                We&apos;re just getting started — help us grow the database.
              </p>
              <p className="text-xs text-[#52525B]">
                Know a rugger, drainer, or scammer? Submit a report with proof to help protect the community.
              </p>
            </div>
          </div>
          <Link
            href="/submit"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-mono text-[#09090B] hover:border-zinc-400 hover:bg-zinc-50 transition-colors"
          >
            <span>Report a Scammer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div className="glass-card rounded-2xl border-amber-400/50 bg-amber-50/70 p-4 text-left text-xs text-amber-900 font-mono">
          {error}
        </div>
      )}

      {/* Inline Scan Result Popup */}
      {result && !error && (
        <div className="glass-card rounded-2xl overflow-hidden text-left">
          {profile ? (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <TrustBadge state={profile.trustState} />
                    {result.matchedAssociate && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-900 font-mono text-[11px] font-medium">
                        Circle Associate: @{result.matchedAssociate}
                      </span>
                    )}
                    {profile.totalEstimatedStolenUsd > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-[#09090B] font-mono text-[11px] font-medium">
                        {formatUsd(profile.totalEstimatedStolenUsd)} est. stolen
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-mono font-semibold text-[#09090B]">
                      @{profile.currentHandle}
                    </span>
                    {profile.xUserId && (
                      <span className="text-xs font-mono text-[#52525B]">
                        ID: {profile.xUserId}
                      </span>
                    )}
                  </div>
                </div>

                <Link
                  href={`/scammer/${profile.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#09090B] text-white text-xs font-mono hover:bg-zinc-800 transition-colors"
                >
                  <span>Open Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {profile.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full border border-zinc-200 bg-white/80 text-[11px] font-mono text-zinc-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="rounded-xl border border-zinc-200/80 bg-white/70 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#52525B] mb-1.5">
                  <History className="w-3 h-3" />
                  <span>Handle History</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  {profile.handleHistory.map((handle, idx) => (
                    <div key={`${handle}-${idx}`} className="flex items-center gap-1.5">
                      <span
                        className={
                          handle === profile.currentHandle
                            ? 'text-[#09090B] font-semibold'
                            : 'text-[#52525B]'
                        }
                      >
                        @{handle}
                      </span>
                      {idx < profile.handleHistory.length - 1 && (
                        <ArrowRight className="w-3 h-3 text-zinc-400" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                <div className="rounded-xl border border-zinc-200/80 bg-white/70 px-3 py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#52525B]">
                    <Wallet className="w-3.5 h-3.5" />
                    Linked Wallets
                  </span>
                  <span className="font-semibold text-[#09090B]">
                    {profile.linkedWallets.length}
                  </span>
                </div>
                <div className="rounded-xl border border-zinc-200/80 bg-white/70 px-3 py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#52525B]">
                    <Coins className="w-3.5 h-3.5" />
                    Rugged Token CAs
                  </span>
                  <span className="font-semibold text-[#09090B]">
                    {profile.ruggedTokens.length}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-700">
                    No verified dossier matched
                  </p>
                  <p className="text-xs font-mono text-[#52525B]">
                    Target: {result.normalizedQuery}
                  </p>
                </div>
              </div>
              <Link
                href={`/submit${result.queryKind === 'handle' && result.normalizedQuery ? `?handle=${encodeURIComponent(result.normalizedQuery)}` : ''}`}
                className="text-xs font-mono text-[#09090B] underline underline-offset-4 hover:text-zinc-600"
              >
                Submit evidence →
              </Link>
            </div>
          )}

          {/* Live DexScreener Token CA Telemetry */}
          {tokenIntel && tokenIntel.found && (
            <div className="border-t border-zinc-200/80 bg-white/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#52525B]">
                <span>LIVE DEXSCREENER TOKEN TELEMETRY</span>
                {tokenIntel.pairUrl && (
                  <a
                    href={tokenIntel.pairUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#09090B] hover:underline"
                  >
                    <span>DexScreener</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="flex flex-wrap gap-3 text-xs font-mono text-[#09090B]">
                <span className="px-2 py-0.5 rounded bg-zinc-900 text-white">
                  {tokenIntel.statusBadge}
                </span>
                {tokenIntel.liquidityUsd !== null && (
                  <span>Liq: {formatUsd(tokenIntel.liquidityUsd)}</span>
                )}
                {tokenIntel.marketCap !== null && (
                  <span>MC: {formatUsd(tokenIntel.marketCap)}</span>
                )}
                {tokenIntel.priceUsd && <span>Price: ${tokenIntel.priceUsd}</span>}
              </div>
            </div>
          )}

          {/* Live BTC Mempool Telemetry */}
          {btcIntel && (
            <div className="border-t border-zinc-200/80 bg-white/60 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#52525B]">
                  Live BTC Mempool Telemetry
                </span>
                <a
                  href={btcIntel.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-mono text-[#52525B] hover:text-[#09090B]"
                >
                  <span>mempool.space</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {btcIntel.kind === 'address' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">Confirmed</div>
                    <div className="text-[#09090B] mt-0.5">
                      {formatSatsToBtc(btcIntel.confirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">Unconfirmed</div>
                    <div className="text-[#09090B] mt-0.5">
                      {formatSatsToBtc(btcIntel.unconfirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5 col-span-2 sm:col-span-1">
                    <div className="text-[#52525B] text-[10px] uppercase">Transactions</div>
                    <div className="text-[#09090B] mt-0.5">{btcIntel.txCount}</div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">Status</div>
                    <div
                      className={
                        btcIntel.confirmed ? 'text-emerald-700 mt-0.5' : 'text-amber-700 mt-0.5'
                      }
                    >
                      {btcIntel.confirmed ? `Conf #${btcIntel.blockHeight}` : 'Unconfirmed'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">Total Output</div>
                    <div className="text-[#09090B] mt-0.5">
                      {formatSatsToBtc(btcIntel.totalOutputSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">Fee Rate</div>
                    <div className="text-[#09090B] mt-0.5">{btcIntel.feeRateSatVb} sat/vB</div>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-white/80 p-2.5">
                    <div className="text-[#52525B] text-[10px] uppercase">RBF Signal</div>
                    <div
                      className={
                        btcIntel.unconfirmedRbfRisk ? 'text-red-600 mt-0.5' : 'text-[#09090B] mt-0.5'
                      }
                    >
                      {btcIntel.rbfEnabled ? 'Opt-In RBF' : 'Final'}
                    </div>
                  </div>
                </div>
              )}

              {((btcIntel.kind === 'address' && btcIntel.hasUnconfirmedRbfRisk) ||
                (btcIntel.kind === 'tx' && btcIntel.unconfirmedRbfRisk)) && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-50/90 px-3 py-2 flex items-center gap-2 text-xs text-amber-900 font-mono">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Unconfirmed Replace-By-Fee (RBF) transaction detected — 0-conf settlement unsafe.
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
